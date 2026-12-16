import express from 'express';
const router = express.Router();
import { DataTypes, Op } from 'sequelize';
import defineDefect from '../../models/defects.js';
import defineCase from '../../models/cases.js';
import defineFolder from '../../models/folders.js';
import authMiddleware from '../../middleware/auth.js';
import visibilityMiddleware from '../../middleware/verifyVisible.js';
import { defectsPageSize } from '../../config/defect.js';

// query parameter -> column of `defects`. Each is compared as a whole, ignoring case.
const textFilters = {
  area: 'area',
  buildVersion: 'buildVersion',
  priority: 'defectPriority',
  reporter: 'reporter',
  assignee: 'assignee',
  status: 'status',
};

// a row id as the List Defects page sends it: 1 to 10 digits
const isNumericId = (value) => typeof value === 'string' && /^\d{1,10}$/.test(value);
const isEmpty = (value) => value === undefined || value === '';

export default function (sequelize) {
  const { verifySignedIn } = authMiddleware(sequelize);
  const { verifyProjectVisibleFromProjectId } = visibilityMiddleware(sequelize);
  const Defect = defineDefect(sequelize, DataTypes);
  const Case = defineCase(sequelize, DataTypes);
  const Folder = defineFolder(sequelize, DataTypes);
  Defect.belongsTo(Case, { foreignKey: 'caseId' });
  Case.belongsTo(Folder, { foreignKey: 'folderId' });

  router.get('/', verifySignedIn, verifyProjectVisibleFromProjectId, async (req, res) => {
    const { projectId, testCaseId, defectId } = req.query;

    if (!isNumericId(testCaseId)) {
      return res.status(400).json({ error: 'testCaseId is required and must be a number' });
    }
    if (!isEmpty(defectId) && !isNumericId(defectId)) {
      return res.status(400).json({ error: 'defectId must be a number' });
    }

    try {
      // Sequelize escapes every value below; no SQL is put together from the request by hand.
      const where = { caseId: Number(testCaseId) };
      if (!isEmpty(defectId)) {
        where.id = Number(defectId);
      }
      // a filter that was left empty is not part of the query
      const conditions = [];
      for (const [param, column] of Object.entries(textFilters)) {
        const value = typeof req.query[param] === 'string' ? req.query[param].trim() : '';
        if (value) {
          conditions.push(
            sequelize.where(sequelize.fn('lower', sequelize.col(`Defect.${column}`)), sequelize.fn('lower', value))
          );
        }
      }
      if (conditions.length > 0) {
        where[Op.and] = conditions;
      }

      // the role was checked on req.query.projectId; only defects of cases of that project are listed
      const include = [
        {
          model: Case,
          attributes: ['id', 'title'],
          required: true,
          include: [{ model: Folder, attributes: [], required: true, where: { projectId: Number(projectId) } }],
        },
      ];

      const total = await Defect.count({ where, include });
      const lastPage = Math.max(1, Math.ceil(total / defectsPageSize));
      // a page past the end (the last row of the last page was deleted) becomes the last page
      const page = Math.min(Math.max(1, parseInt(req.query.page, 10) || 1), lastPage);
      const rows = await Defect.findAll({
        where,
        include,
        order: [['id', 'ASC']],
        limit: defectsPageSize,
        offset: (page - 1) * defectsPageSize,
      });

      res.json({
        defects: rows.map((defect) => ({
          id: defect.id,
          caseId: defect.caseId,
          caseTitle: defect.Case.title,
          defectTitle: defect.defectTitle,
          reporter: defect.reporter,
          assignee: defect.assignee,
          status: defect.status,
        })),
        total,
        page,
        pageSize: defectsPageSize,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
