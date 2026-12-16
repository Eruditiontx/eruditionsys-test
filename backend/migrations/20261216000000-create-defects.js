// Defects get a table of their own, so a case can have many and each has its own ID (the "Defect Id"
// of the List Defects page). Until now a case held one defect in ten nullable columns of `cases`;
// those are copied into `defects` and dropped.
// The columns are dropped with ALTER TABLE, not queryInterface.removeColumn, which rebuilds the
// table on SQLite and loses AUTOINCREMENT, ON DELETE CASCADE and the testCaseId index.
const defectColumns = (Sequelize) => ({
  defectTitle: Sequelize.TEXT,
  defectSteps: Sequelize.STRING(1000),
  severity: Sequelize.STRING(30),
  defectPriority: Sequelize.STRING(10),
  reporter: Sequelize.STRING(50),
  assignee: Sequelize.STRING(50),
  buildVersion: Sequelize.STRING(15),
  status: Sequelize.STRING(15),
  environment: Sequelize.STRING(15),
  area: Sequelize.STRING(15),
});

export async function up(queryInterface, Sequelize) {
  const columns = defectColumns(Sequelize);
  const names = Object.keys(columns);

  await queryInterface.createTable('defects', {
    id: {
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
      type: Sequelize.INTEGER,
    },
    caseId: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'cases',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    ...Object.fromEntries(names.map((name) => [name, { type: columns[name], allowNull: true }])),
    createdAt: {
      allowNull: false,
      type: Sequelize.DATE,
    },
    updatedAt: {
      allowNull: false,
      type: Sequelize.DATE,
    },
  });
  await queryInterface.addIndex('defects', ['caseId']);

  const quoted = names.map((name) => `\`${name}\``).join(', ');
  await queryInterface.sequelize.query(
    `INSERT INTO \`defects\` (\`caseId\`, ${quoted}, \`createdAt\`, \`updatedAt\`)
     SELECT \`id\`, ${quoted}, \`updatedAt\`, \`updatedAt\` FROM \`cases\` WHERE \`defectTitle\` IS NOT NULL`
  );
  for (const name of names) {
    await queryInterface.sequelize.query(`ALTER TABLE \`cases\` DROP COLUMN \`${name}\``);
  }
}

// A case goes back to holding one defect: its newest. Older defects of the same case are lost.
export async function down(queryInterface, Sequelize) {
  const types = {
    defectTitle: 'TEXT',
    defectSteps: 'VARCHAR(1000)',
    severity: 'VARCHAR(30)',
    defectPriority: 'VARCHAR(10)',
    reporter: 'VARCHAR(50)',
    assignee: 'VARCHAR(50)',
    buildVersion: 'VARCHAR(10)',
    status: 'VARCHAR(15)',
    environment: 'VARCHAR(15)',
    area: 'VARCHAR(15)',
  };
  for (const name of Object.keys(defectColumns(Sequelize))) {
    await queryInterface.sequelize.query(`ALTER TABLE \`cases\` ADD COLUMN \`${name}\` ${types[name]} DEFAULT NULL`);
    await queryInterface.sequelize.query(
      `UPDATE \`cases\` SET \`${name}\` = (
         SELECT \`${name}\` FROM \`defects\` WHERE \`defects\`.\`caseId\` = \`cases\`.\`id\` ORDER BY \`defects\`.\`id\` DESC LIMIT 1
       )`
    );
  }
  await queryInterface.dropTable('defects');
}
