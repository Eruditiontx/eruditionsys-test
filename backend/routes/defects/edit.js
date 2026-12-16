import express from 'express';
const router = express.Router();
import authMiddleware from '../../middleware/auth.js';
import editableMiddleware from '../../middleware/verifyEditable.js';
import defectCaseMiddleware from '../../middleware/defectCase.js';
import { getDefectError, pickDefectFields } from '../../config/defect.js';

export default function (sequelize) {
  const { verifySignedIn } = authMiddleware(sequelize);
  const { verifyProjectDeveloperFromCaseId } = editableMiddleware(sequelize);
  const { loadDefect } = defectCaseMiddleware(sequelize);

  // The Update Defect page saves every value of the defect together. Its case cannot be changed.
  router.put('/:defectId', verifySignedIn, loadDefect, verifyProjectDeveloperFromCaseId, async (req, res) => {
    const defectError = getDefectError(req.body);
    if (defectError) {
      return res.status(400).json({ error: defectError });
    }

    try {
      await req.defect.update(pickDefectFields(req.body));
      res.json(req.defect);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
