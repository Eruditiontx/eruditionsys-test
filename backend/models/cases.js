function defineCase(sequelize, DataTypes) {
  const Case = sequelize.define('Case', {
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    state: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    priority: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    type: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    automationStatus: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    description: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    template: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    preConditions: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    expectedResults: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    folderId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'folder',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    // user-supplied ID such as "LOGIN-001"; null until it is first saved from the case page
    testCaseId: {
      type: DataTypes.STRING(12),
      allowNull: true,
    },
    // the "Create Defect" section of the case page and tab of a run; all null until a defect is saved (config/defect.js)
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
    // "priority" above is the priority of the case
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
      type: DataTypes.STRING(10),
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
  });

  Case.associate = (models) => {
    Case.belongsTo(models.Folder, {
      foreignKey: 'folderId',
      onDelete: 'CASCADE',
    });
    Case.belongsToMany(models.Step, {
      through: 'caseSteps',
    });
    Case.belongsToMany(models.Tags, {
      through: 'caseTags',
      foreignKey: 'caseId',
      otherKey: 'tagId',
    });
  };

  return Case;
}

export default defineCase;
