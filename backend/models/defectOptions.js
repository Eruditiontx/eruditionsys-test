// One entry of a dropdown of the defect pages (area, priority, status, severity or environment).
function defineDefectOption(sequelize, DataTypes) {
  const DefectOption = sequelize.define(
    'DefectOption',
    {
      kind: {
        type: DataTypes.STRING(15),
        allowNull: false,
      },
      value: {
        type: DataTypes.STRING(30),
        allowNull: false,
      },
      position: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    { tableName: 'defectOptions', timestamps: false }
  );

  return DefectOption;
}

export default defineDefectOption;
