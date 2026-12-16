// The lists behind the dropdowns of the List Defects and Update Defect pages, which load them from
// the database. `value` is what a defect stores; `position` is the order within a `kind`.
// The values are written out here and not imported from config/defect.js: a migration must keep
// doing the same thing when the config changes later.
const options = {
  area: ['frontend', 'backend', 'infrastructure', 'database', 'other'],
  priority: ['Critical', 'High', 'Medium', 'Low'],
  status: ['Open', 'Closed', 'Pending'],
  severity: ['L1', 'L2', 'L3', 'L4'],
  environment: ['QA', 'Dev', 'Stage', 'Production'],
};

export async function up(queryInterface, Sequelize) {
  await queryInterface.createTable('defectOptions', {
    id: {
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
      type: Sequelize.INTEGER,
    },
    kind: {
      type: Sequelize.STRING(15),
      allowNull: false,
    },
    value: {
      type: Sequelize.STRING(30),
      allowNull: false,
    },
    position: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },
  });
  await queryInterface.addIndex('defectOptions', ['kind', 'value'], { unique: true });

  const rows = Object.entries(options).flatMap(([kind, values]) =>
    values.map((value, position) => ({ kind, value, position }))
  );
  await queryInterface.bulkInsert('defectOptions', rows);
}

export async function down(queryInterface) {
  await queryInterface.dropTable('defectOptions');
}
