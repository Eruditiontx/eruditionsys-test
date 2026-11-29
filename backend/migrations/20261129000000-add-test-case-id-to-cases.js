export async function up(queryInterface, Sequelize) {
  // nullable: cases that existed before, and cases made by the create dialog, import or clone, have no ID yet
  await queryInterface.addColumn('cases', 'testCaseId', {
    type: Sequelize.STRING(12),
    allowNull: true,
    defaultValue: null,
  });

  // not unique: the ID only has to be unique inside a project, which the routes check
  await queryInterface.addIndex('cases', ['testCaseId'], {
    name: 'cases_testCaseId',
  });
}

export async function down(queryInterface) {
  await queryInterface.removeIndex('cases', 'cases_testCaseId');
  await queryInterface.removeColumn('cases', 'testCaseId');
}
