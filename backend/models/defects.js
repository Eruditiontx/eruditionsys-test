// A defect raised against a case. A case can have many; the rules for the values are in config/defect.js.
function defineDefect(sequelize, DataTypes) {
  const Defect = sequelize.define(
    'Defect',
    {
      caseId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: 'cases',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      defectTitle: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      defectSteps: {
        type: DataTypes.STRING(1000),
        allowNull: true,
      },
      severity: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      // named like the old column of `cases`, where "priority" is the priority of the case
      defectPriority: {
        type: DataTypes.STRING(10),
        allowNull: true,
      },
      reporter: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      assignee: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      buildVersion: {
        type: DataTypes.STRING(15),
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING(15),
        allowNull: true,
      },
      environment: {
        type: DataTypes.STRING(15),
        allowNull: true,
      },
      area: {
        type: DataTypes.STRING(15),
        allowNull: true,
      },
    },
    { tableName: 'defects' }
  );

  Defect.associate = (models) => {
    Defect.belongsTo(models.Case, {
      foreignKey: 'caseId',
      onDelete: 'CASCADE',
    });
  };

  return Defect;
}

export default defineDefect;
