import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { createTestDatabase, bearerFor } from '../../testUtils/database.js';
import { defineModels, createUser, createProject } from '../../testUtils/fixtures.js';
import casesEditRoute from './edit.js';
import casesCloneRoute from './clone.js';

const defect = {
  defectTitle: 'Login button does nothing',
  defectSteps: '1. Open the login page\n2. Click "Log in"',
  severity: 'L2',
  defectPriority: 'High',
  reporter: 'Ada',
  assignee: 'Grace',
  buildVersion: '1.4.2',
  status: 'Open',
  environment: 'QA',
  area: 'frontend',
};

describe('defect of a case', () => {
  let app;
  let models;
  let owner;
  let own;

  // One app and database for the whole file: the route modules keep a single
  // router, so building the routes twice would leave the first handlers in place.
  beforeAll(async () => {
    const sequelize = await createTestDatabase();
    models = defineModels(sequelize);
    app = express();
    app.use(express.json());
    app.use('/cases', casesCloneRoute(sequelize));
    app.use('/cases', casesEditRoute(sequelize));
  });

  beforeEach(async () => {
    owner = await createUser(models, 'owner');
    own = await createProject(models, owner);
    await own.testCase.update({ testCaseId: 'LOGIN-001' });
  });

  const updateCase = (body) =>
    request(app).put(`/cases/${own.testCase.id}`).set('Authorization', bearerFor(owner.id)).send(body);
  const stored = async (id = own.testCase.id) => (await models.Case.findByPk(id)).get({ plain: true });

  it('saves all defect values with the case', async () => {
    const res = await updateCase({ title: 'renamed', ...defect });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject(defect);
    expect(await stored()).toMatchObject({ title: 'renamed', priority: 0, ...defect });
  });

  it('saves a title of any length without cutting it', async () => {
    const defectTitle = `#${own.testCase.id} LOGIN-001 ${'x'.repeat(500)}`;
    const res = await updateCase({ ...defect, defectTitle });
    expect(res.status).toBe(200);
    expect((await stored()).defectTitle).toBe(defectTitle);
  });

  it('leaves the defect alone when the body has no defect values', async () => {
    await updateCase(defect);
    const nulls = Object.fromEntries(Object.keys(defect).map((name) => [name, null]));
    expect((await updateCase({ title: 'renamed' })).status).toBe(200);
    expect((await updateCase({ title: 'renamed again', ...nulls })).status).toBe(200);
    expect(await stored()).toMatchObject({ title: 'renamed again', ...defect });
  });

  it.each([
    [{ defectTitle: undefined }, 'Defect title is required'],
    [{ defectSteps: '   ' }, 'Steps to reproduce is required'],
    [{ defectSteps: 'x'.repeat(1001) }, 'Steps to reproduce must be at most 1000 characters'],
    [{ reporter: 'x'.repeat(26) }, 'Reporter must be at most 25 characters'],
    [{ assignee: 'x'.repeat(26) }, 'Assignee must be at most 25 characters'],
    [{ buildVersion: 'x'.repeat(11) }, 'Build version must be at most 10 characters'],
    [{ severity: 'L5' }, 'Severity must be one of L1, L2, L3, L4'],
    [{ defectPriority: 0 }, 'Priority is required'],
    [{ status: 'Done' }, 'Status must be one of Open, Closed, Pending'],
    [{ environment: '' }, 'Environment is required'],
    [{ area: 'Frontend' }, 'Area must be one of frontend, backend, infrastructure, database'],
  ])('rejects the defect with %j and saves nothing', async (change, error) => {
    const res = await updateCase({ title: 'renamed', ...defect, ...change });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe(error);
    expect(await stored()).toMatchObject({ title: 'case', defectTitle: null, area: null });
  });

  it('does not copy the defect to a clone', async () => {
    await updateCase(defect);
    const res = await request(app)
      .post(`/cases/clone?projectId=${own.project.id}`)
      .set('Authorization', bearerFor(owner.id))
      .send({ caseIds: [own.testCase.id], targetFolderId: own.otherFolder.id });
    expect(res.status).toBe(200);
    const clone = await models.Case.findOne({ where: { folderId: own.otherFolder.id } });
    expect(clone.get({ plain: true })).toMatchObject({ title: 'case', defectTitle: null, status: null, area: null });
  });
});
