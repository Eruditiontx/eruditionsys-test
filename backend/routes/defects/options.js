import express from 'express';
const router = express.Router();
import { DataTypes } from 'sequelize';
import defineDefectOption from '../../models/defectOptions.js';
import authMiddleware from '../../middleware/auth.js';

export default function (sequelize) {
  const { verifySignedIn } = authMiddleware(sequelize);
  const DefectOption = defineDefectOption(sequelize, DataTypes);

  // The dropdown lists of the defect pages, read from the database on every call.
  router.get('/options', verifySignedIn, async (req, res) => {
    try {
      const rows = await DefectOption.findAll({
        order: [
          ['kind', 'ASC'],
          ['position', 'ASC'],
        ],
      });
      const options = { area: [], priority: [], status: [], severity: [], environment: [] };
      for (const row of rows) {
        if (options[row.kind]) {
          options[row.kind].push(row.value);
        }
      }
      res.json(options);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
