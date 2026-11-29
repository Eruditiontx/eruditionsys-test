import express from 'express';
const router = express.Router();
import { DataTypes } from 'sequelize';
import defineCase from '../../models/cases.js';
import authMiddleware from '../../middleware/auth.js';
import editableMiddleware from '../../middleware/verifyEditable.js';
import caseOwnership from '../../middleware/caseOwnership.js';
import { getTestCaseIdError } from '../../config/testCaseId.js';

export default function (sequelize) {
  const { verifySignedIn } = authMiddleware(sequelize);
  const { verifyProjectDeveloperFromCaseId } = editableMiddleware(sequelize);
  const Case = defineCase(sequelize, DataTypes);
  const { findProjectIdOfCase, testCaseIdTakenInProject } = caseOwnership(sequelize);

  // The only way to change a test case ID once the case has one (PUT /cases/:caseId ignores it then).
  router.put('/:caseId/testcaseid', verifySignedIn, verifyProjectDeveloperFromCaseId, async (req, res) => {
    const caseId = req.params.caseId;
    const testCaseId = req.body.testCaseId;

    const idError = getTestCaseIdError(testCaseId);
    if (idError) {
      return res.status(400).json({ error: idError });
    }

    try {
      const testcase = await Case.findByPk(caseId);
      if (!testcase) {
        return res.status(404).json({ error: 'Case not found' });
      }

      const projectId = await findProjectIdOfCase(caseId);
      if (await testCaseIdTakenInProject(testCaseId, projectId, caseId)) {
        return res.status(409).json({ error: 'Test case ID must be unique' });
      }

      await testcase.update({ testCaseId });
      res.json(testcase);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
