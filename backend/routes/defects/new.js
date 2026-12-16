import express from 'express';
const router = express.Router();
import { DataTypes } from 'sequelize';
import defineDefect from '../../models/defects.js';
import defineCase from '../../models/cases.js';
import authMiddleware from '../../middleware/auth.js';
import editableMiddleware from '../../middleware/verifyEditable.js';
import { getDefectError, pickDefectFields } from '../../config/defect.js';

export default function (sequelize) {
  const { verifySignedIn } = authMiddleware(sequelize);
  const { verifyProjectDeveloperFromCaseId } = editableMiddleware(sequelize);
  const Defect = defineDefect(sequelize, DataTypes);
  const Case = defineCase(sequelize, DataTypes);

  // Adds a defect to the case named by ?caseId. The "Create Defect" tab of a run uses it.
  router.post('/', verifySignedIn, verifyProjectDeveloperFromCaseId, async (req, res) => {
    try {
      const testCase = await Case.findByPk(req.query.caseId);
      if (!testCase) {
        return res.status(404).json({ error: 'Case not found' });
      }
      // a defect is raised against a case that can be named: it needs its test case ID first
      if (!testCase.testCaseId) {
        return res.status(400).json({ error: 'The case has no test case ID' });
      }
      const defectError = getDefectError(req.body);
      if (defectError) {
        return res.status(400).json({ error: defectError });
      }

      const defect = await Defect.create({ caseId: testCase.id, ...pickDefectFields(req.body) });
      res.status(201).json(defect);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
