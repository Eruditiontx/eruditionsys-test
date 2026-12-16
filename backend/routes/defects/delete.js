import express from 'express';
const router = express.Router();
import authMiddleware from '../../middleware/auth.js';
import editableMiddleware from '../../middleware/verifyEditable.js';
import defectCaseMiddleware from '../../middleware/defectCase.js';

export default function (sequelize) {
  const { verifySignedIn } = authMiddleware(sequelize);
  const { verifyProjectDeveloperFromCaseId } = editableMiddleware(sequelize);
  const { loadDefect } = defectCaseMiddleware(sequelize);

  router.delete('/:defectId', verifySignedIn, loadDefect, verifyProjectDeveloperFromCaseId, async (req, res) => {
    try {
      await req.defect.destroy();
      res.status(204).send();
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
