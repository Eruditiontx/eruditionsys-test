// The values of the "Create Defect" section of the case page. All nullable: a case has no defect until one is saved.
// "priority" is already the priority of the case itself, so the defect's priority is stored as defectPriority.
const columns = (Sequelize) => ({
  defectTitle: Sequelize.STRING(100),
  defectSteps: Sequelize.STRING(1000),
  severity: Sequelize.STRING(30),
  defectPriority: Sequelize.STRING(10),
  reporter: Sequelize.STRING(50),
  assignee: Sequelize.STRING(50),
  buildVersion: Sequelize.STRING(10),
  status: Sequelize.STRING(15),
  environment: Sequelize.STRING(15),
  area: Sequelize.STRING(15),
});

export async function up(queryInterface, Sequelize) {
  for (const [name, type] of Object.entries(columns(Sequelize))) {
    await queryInterface.addColumn('cases', name, {
      type,
      allowNull: true,
      defaultValue: null,
    });
  }
}

export async function down(queryInterface, Sequelize) {
  for (const name of Object.keys(columns(Sequelize)).reverse()) {
    await queryInterface.removeColumn('cases', name);
  }
}
