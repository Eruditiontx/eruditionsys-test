import express from 'express';
const router = express.Router();
import { DataTypes } from 'sequelize';
import defineCase from '../../models/cases.js';
import authMiddleware from '../../middleware/auth.js';
import visibilityMiddleware from '../../middleware/verifyVisible.js';
import defectCaseMiddleware from '../../middleware/defectCase.js';

export default function (sequelize) {
  const { verifySignedIn } = authMiddleware(sequelize);
  const { verifyProjectVisibleFromCaseId } = visibilityMiddleware(sequelize);
  const { loadDefect } = defectCaseMiddleware(sequelize);
  const Case = defineCase(sequelize, DataTypes);

  router.get('/:defectId', verifySignedIn, loadDefect, verifyProjectVisibleFromCaseId, async (req, res) => {
    try {
      const testCase = await Case.findByPk(req.defect.caseId, { attributes: ['title'] });
      res.json({ ...req.defect.get({ plain: true }), caseTitle: testCase ? testCase.title : null });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
