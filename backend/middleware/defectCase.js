import { DataTypes } from 'sequelize';
import defineDefect from '../models/defects.js';

/**
 * For routes on /defects/:defectId. Loads the defect into req.defect and names its case in
 * req.params.caseId, so that the ...FromCaseId middleware of verifyVisible.js and verifyEditable.js
 * can check the caller's role on the project of the defect. Put it before them.
 */
export default function defectCaseMiddleware(sequelize) {
  const Defect = defineDefect(sequelize, DataTypes);

  async function loadDefect(req, res, next) {
    // the ID is the row id of the defect: digits only
    if (!/^\d{1,10}$/.test(req.params.defectId)) {
      return res.status(404).json({ error: 'Defect not found' });
    }

    try {
      const defect = await Defect.findByPk(Number(req.params.defectId));
      if (!defect) {
        return res.status(404).json({ error: 'Defect not found' });
      }
      req.defect = defect;
      req.params.caseId = String(defect.caseId);
      next();
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  return { loadDefect };
}
