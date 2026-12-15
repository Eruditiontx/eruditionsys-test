// The "Create Defect" tab of a run fills defectTitle with the ID and title of the case, which can be
// longer than 100 characters, so the column becomes TEXT.
// queryInterface.changeColumn is not used: on SQLite it rebuilds the table and loses AUTOINCREMENT,
// ON DELETE CASCADE and the testCaseId index. Swapping the column with ALTER TABLE keeps them.
async function retype(queryInterface, type) {
  await queryInterface.sequelize.query(`ALTER TABLE \`cases\` ADD COLUMN \`defectTitleNew\` ${type} DEFAULT NULL`);
  await queryInterface.sequelize.query('UPDATE `cases` SET `defectTitleNew` = `defectTitle`');
  await queryInterface.sequelize.query('ALTER TABLE `cases` DROP COLUMN `defectTitle`');
  await queryInterface.sequelize.query('ALTER TABLE `cases` RENAME COLUMN `defectTitleNew` TO `defectTitle`');
}

export async function up(queryInterface) {
  await retype(queryInterface, 'TEXT');
}

// SQLite does not enforce the length, so longer titles are kept
export async function down(queryInterface) {
  await retype(queryInterface, 'VARCHAR(100)');
}
