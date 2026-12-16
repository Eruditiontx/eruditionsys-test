import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { createTestDatabase, bearerFor } from '../../testUtils/database.js';
import { defineModels, createUser, createProject, createCase, createDefect } from '../../testUtils/fixtures.js';
import defectsOptionsRoute from './options.js';
import defectsShowRoute from './show.js';
import defectsNewRoute from './new.js';
import defectsEditRoute from './edit.js';
import defectsDeleteRoute from './delete.js';
import defectsIndexRoute from './index.js';

const values = {
  defectTitle: 'Login button does nothing',
  defectSteps: '1. Open the login page\n2. Click "Log in"',
  severity: 'L2',
  defectPriority: 'High',
  reporter: 'Ada Lovelace',
  assignee: 'Grace Hopper',
  buildVersion: '1.4.2-RC1',
  status: 'Open',
  environment: 'QA',
  area: 'backend',
};

describe('defects', () => {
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
    app.use('/defects', defectsOptionsRoute(sequelize));
    app.use('/defects', defectsIndexRoute(sequelize));
    app.use('/defects', defectsShowRoute(sequelize));
    app.use('/defects', defectsNewRoute(sequelize));
    app.use('/defects', defectsEditRoute(sequelize));
    app.use('/defects', defectsDeleteRoute(sequelize));
  });

  beforeEach(async () => {
    owner = await createUser(models, 'owner');
    own = await createProject(models, owner);
    await own.testCase.update({ testCaseId: 'LOGIN-001', title: 'Login works' });
  });

  const as = (user, req) => req.set('Authorization', bearerFor(user.id));
  const list = (query, user = owner) =>
    as(user, request(app).get('/defects')).query({ projectId: own.project.id, testCaseId: own.testCase.id, ...query });
  const ids = (res) => res.body.defects.map((defect) => defect.id);

  describe('GET /defects/options', () => {
    it('returns the dropdown lists from the database, in their order', async () => {
      const res = await as(owner, request(app).get('/defects/options'));
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        area: ['frontend', 'backend', 'infrastructure', 'database', 'other'],
        priority: ['Critical', 'High', 'Medium', 'Low'],
        status: ['Open', 'Closed', 'Pending'],
        severity: ['L1', 'L2', 'L3', 'L4'],
        environment: ['QA', 'Dev', 'Stage', 'Production'],
      });
    });

    it('reads the lists again on every call', async () => {
      const added = await models.DefectOption.create({ kind: 'status', value: 'Deferred', position: 3 });
      const res = await as(owner, request(app).get('/defects/options'));
      expect(res.body.status).toEqual(['Open', 'Closed', 'Pending', 'Deferred']);
      await added.destroy();
    });

    it('needs a signed-in user', async () => {
      expect((await request(app).get('/defects/options')).status).toBe(401);
    });
  });

  describe('GET /defects', () => {
    it('lists the defects of the case with the columns of the table', async () => {
      const defect = await createDefect(models, own.testCase, values);
      const res = await list();
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        defects: [
          {
            id: defect.id,
            caseId: own.testCase.id,
            caseTitle: 'Login works',
            defectTitle: 'Login button does nothing',
            reporter: 'Ada Lovelace',
            assignee: 'Grace Hopper',
            status: 'Open',
          },
        ],
        total: 1,
        page: 1,
        pageSize: 24,
      });
    });

    it('gives every row the title of its own defect, however long', async () => {
      const longTitle = 'Checkout fails '.repeat(40).trim();
      const first = await createDefect(models, own.testCase, { defectTitle: 'Login button does nothing' });
      const second = await createDefect(models, own.testCase, { defectTitle: longTitle });
      const res = await list();
      expect(res.body.defects.map(({ id, defectTitle }) => ({ id, defectTitle }))).toEqual([
        { id: first.id, defectTitle: 'Login button does nothing' },
        { id: second.id, defectTitle: longTitle },
      ]);
    });

    it('keeps the defect title on a filtered search', async () => {
      await createDefect(models, own.testCase, { defectTitle: 'Open one', status: 'Open' });
      const closed = await createDefect(models, own.testCase, { defectTitle: 'Closed one', status: 'Closed' });
      const res = await list({ status: 'closed' });
      expect(res.body.defects).toHaveLength(1);
      expect(res.body.defects[0]).toMatchObject({ id: closed.id, defectTitle: 'Closed one' });
    });

    it('lists only the defects of the test case that was asked for', async () => {
      const otherCase = await createCase(models, own.folder, 'other case');
      const mine = await createDefect(models, own.testCase);
      await createDefect(models, otherCase);
      expect(ids(await list())).toEqual([mine.id]);
    });

    it.each([
      ['a missing', {}],
      ['an empty', { testCaseId: '' }],
      ['a non-numeric', { testCaseId: 'LOGIN-001' }],
      ['a negative', { testCaseId: '-1' }],
      ['a decimal', { testCaseId: '1.5' }],
      ['an 11-digit', { testCaseId: '12345678901' }],
    ])('rejects %s test case ID', async (_name, query) => {
      const res = await as(owner, request(app).get('/defects')).query({ projectId: own.project.id, ...query });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('testCaseId is required and must be a number');
    });

    it.each(['abc', '1 OR 1=1', '1.5', '12345678901'])('rejects the defect ID %j', async (defectId) => {
      const res = await list({ defectId });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('defectId must be a number');
    });

    describe('optional filters', () => {
      let match;

      beforeEach(async () => {
        match = await createDefect(models, own.testCase, values);
        await createDefect(models, own.testCase, {
          defectPriority: 'Low',
          reporter: 'Alan Turing',
          assignee: 'Edsger Dijkstra',
          buildVersion: '2.0.0',
          status: 'Closed',
          area: 'frontend',
        });
      });

      it('returns every defect of the case when no optional filter is set', async () => {
        expect((await list()).body.total).toBe(2);
      });

      it('leaves empty filters out of the query', async () => {
        const empty = {
          defectId: '',
          area: '',
          buildVersion: '  ',
          priority: '',
          reporter: '',
          assignee: '',
          status: '',
        };
        expect((await list(empty)).body.total).toBe(2);
      });

      it.each([
        ['area', 'backend'],
        ['buildVersion', '1.4.2-RC1'],
        ['priority', 'High'],
        ['reporter', 'Ada Lovelace'],
        ['assignee', 'Grace Hopper'],
        ['status', 'Open'],
      ])('combines the test case ID with %s', async (param, value) => {
        expect(ids(await list({ [param]: value }))).toEqual([match.id]);
      });

      it('combines the test case ID with the defect ID', async () => {
        expect(ids(await list({ defectId: match.id }))).toEqual([match.id]);
        expect(ids(await list({ defectId: match.id + 1000 }))).toEqual([]);
      });

      it('combines all filters', async () => {
        const all = {
          defectId: match.id,
          area: 'backend',
          buildVersion: '1.4.2-RC1',
          priority: 'High',
          reporter: 'Ada Lovelace',
          assignee: 'Grace Hopper',
          status: 'Open',
        };
        expect(ids(await list(all))).toEqual([match.id]);
        expect(ids(await list({ ...all, status: 'Closed' }))).toEqual([]);
      });

      it.each([
        ['buildVersion', '1.4.2-rc1'],
        ['reporter', 'ADA LOVELACE'],
        ['reporter', 'ada lovelace'],
        ['assignee', 'gRACE hOPPER'],
        ['area', 'BACKEND'],
        ['priority', 'high'],
        ['status', 'OPEN'],
      ])('matches %s without regard to case (%s)', async (param, value) => {
        expect(ids(await list({ [param]: value }))).toEqual([match.id]);
      });

      it('compares the whole value, not a part of it', async () => {
        expect(ids(await list({ reporter: 'Ada' }))).toEqual([]);
      });

      it('treats a filter value as text, not as SQL', async () => {
        const res = await list({ reporter: "x' OR '1'='1" });
        expect(res.status).toBe(200);
        expect(res.body.defects).toEqual([]);
        expect(await models.Defect.count()).toBeGreaterThanOrEqual(2);
      });

      it('returns no rows and a total of 0 when nothing matches', async () => {
        const res = await list({ reporter: 'Nobody' });
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ defects: [], total: 0, page: 1 });
      });
    });

    describe('pagination', () => {
      let created;

      beforeEach(async () => {
        created = [];
        for (let i = 0; i < 50; i += 1) {
          created.push((await createDefect(models, own.testCase, { defectTitle: `defect ${i}` })).id);
        }
      });

      it('returns 24 rows per page, in the order of the defect IDs', async () => {
        const first = await list();
        expect(first.body).toMatchObject({ total: 50, page: 1, pageSize: 24 });
        expect(ids(first)).toEqual(created.slice(0, 24));
        expect(ids(await list({ page: 2 }))).toEqual(created.slice(24, 48));
        expect(ids(await list({ page: 3 }))).toEqual(created.slice(48));
      });

      it('returns the last page for a page past the end', async () => {
        const res = await list({ page: 9 });
        expect(res.body.page).toBe(3);
        expect(ids(res)).toEqual(created.slice(48));
      });

      it('returns the first page for a page that is not a positive number', async () => {
        expect((await list({ page: 'x' })).body.page).toBe(1);
        expect((await list({ page: 0 })).body.page).toBe(1);
      });
    });

    describe('access', () => {
      it('does not list defects of a case of another project', async () => {
        const stranger = await createUser(models, 'stranger');
        const foreign = await createProject(models, stranger);
        await createDefect(models, foreign.testCase);
        // the caller can see their own project, but the case is not in it
        const res = await list({ testCaseId: foreign.testCase.id });
        expect(res.status).toBe(200);
        expect(res.body.defects).toEqual([]);
      });

      it('refuses a user who cannot see the project', async () => {
        const stranger = await createUser(models, 'stranger');
        expect((await list({}, stranger)).status).toBe(403);
      });

      it('lets a reporter of the project read', async () => {
        const reporter = await createUser(models, 'reporter');
        await models.Member.create({ userId: reporter.id, projectId: own.project.id, role: 2 });
        expect((await list({}, reporter)).status).toBe(200);
      });

      it('needs a signed-in user and a project', async () => {
        expect((await request(app).get('/defects').query({ testCaseId: 1 })).status).toBe(401);
        const res = await as(owner, request(app).get('/defects')).query({ testCaseId: 1 });
        expect(res.status).toBe(400);
      });
    });
  });

  describe('GET /defects/:defectId', () => {
    it('returns the record that the title link of the table points to', async () => {
      await createDefect(models, own.testCase, { defectTitle: 'another one' });
      const defect = await createDefect(models, own.testCase, values);
      const res = await as(owner, request(app).get(`/defects/${defect.id}`));
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: defect.id, caseId: own.testCase.id, caseTitle: 'Login works', ...values });
    });

    it.each(['999999', 'abc', '1e3'])('answers 404 for the ID %s', async (id) => {
      const res = await as(owner, request(app).get(`/defects/${id}`));
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Defect not found');
    });

    it('refuses a user who cannot see the project', async () => {
      const defect = await createDefect(models, own.testCase);
      const stranger = await createUser(models, 'stranger');
      expect((await as(stranger, request(app).get(`/defects/${defect.id}`))).status).toBe(403);
    });
  });

  describe('POST /defects', () => {
    const create = (body, user = owner, caseId = own.testCase.id) =>
      as(user, request(app).post('/defects')).query({ caseId }).send(body);

    it('adds a defect to the case each time', async () => {
      const first = await create(values);
      const second = await create({ ...values, reporter: 'Second' });
      expect(first.status).toBe(201);
      expect(second.status).toBe(201);
      expect(first.body).toMatchObject({ caseId: own.testCase.id, ...values });
      expect(second.body.id).not.toBe(first.body.id);
      expect(await models.Defect.count({ where: { caseId: own.testCase.id } })).toBe(2);
    });

    it('refuses a case without a test case ID', async () => {
      await own.testCase.update({ testCaseId: null });
      const res = await create(values);
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('The case has no test case ID');
    });

    it('rejects values that are not valid and saves nothing', async () => {
      const res = await create({ ...values, status: 'Done' });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Status must be one of Open, Closed, Pending');
      expect(await models.Defect.count({ where: { caseId: own.testCase.id } })).toBe(0);
    });

    it('needs the developer role on the project of the case', async () => {
      const reporter = await createUser(models, 'reporter');
      await models.Member.create({ userId: reporter.id, projectId: own.project.id, role: 2 });
      expect((await create(values, reporter)).status).toBe(403);
    });
  });

  describe('PUT /defects/:defectId', () => {
    const changed = {
      defectTitle: 'Login button is hidden',
      defectSteps: 'Open the login page on a phone',
      severity: 'L4',
      defectPriority: 'Low',
      reporter: 'r'.repeat(40),
      assignee: 'a'.repeat(40),
      buildVersion: 'b'.repeat(15),
      status: 'Pending',
      environment: 'Production',
      area: 'other',
    };
    let defect;

    beforeEach(async () => {
      defect = await createDefect(models, own.testCase, values);
    });

    const update = (body, user = owner) => as(user, request(app).put(`/defects/${defect.id}`)).send(body);
    const stored = async () => (await models.Defect.findByPk(defect.id)).get({ plain: true });

    it('shows a changed defect title in the list', async () => {
      await update({ ...values, defectTitle: 'Login button is dead' });
      const res = await list();
      expect(res.body.defects).toHaveLength(1);
      expect(res.body.defects[0]).toMatchObject({ id: defect.id, defectTitle: 'Login button is dead' });
    });

    it('saves every value of the defect', async () => {
      const res = await update(changed);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: defect.id, ...changed });
      expect(await stored()).toMatchObject({ caseId: own.testCase.id, ...changed });
    });

    it('does not move the defect to another case', async () => {
      const otherCase = await createCase(models, own.folder, 'other case');
      expect((await update({ ...changed, caseId: otherCase.id, id: 1 })).status).toBe(200);
      expect(await stored()).toMatchObject({ id: defect.id, caseId: own.testCase.id });
    });

    it.each([
      [{ defectTitle: ' ' }, 'Defect title is required'],
      [{ reporter: 'x'.repeat(41) }, 'Reporter must be at most 40 characters'],
      [{ assignee: 'x'.repeat(41) }, 'Assignee must be at most 40 characters'],
      [{ buildVersion: 'x'.repeat(16) }, 'Build version must be at most 15 characters'],
      [{ severity: 'Critical' }, 'Severity must be one of L1, L2, L3, L4'],
      [{ defectPriority: 'P1' }, 'Priority must be one of Critical, High, Medium, Low'],
      [{ environment: 'Staging' }, 'Environment must be one of QA, Dev, Stage, Production'],
      [{ area: undefined }, 'Area is required'],
    ])('rejects %j and saves nothing', async (change, error) => {
      const res = await update({ ...changed, ...change });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe(error);
      expect(await stored()).toMatchObject(values);
    });

    it('needs the developer role', async () => {
      const reporter = await createUser(models, 'reporter');
      await models.Member.create({ userId: reporter.id, projectId: own.project.id, role: 2 });
      expect((await update(changed, reporter)).status).toBe(403);
      expect(await stored()).toMatchObject(values);
    });

    it('answers 404 for a defect that does not exist', async () => {
      const res = await as(owner, request(app).put('/defects/999999')).send(changed);
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /defects/:defectId', () => {
    it('deletes the record, which then leaves the list, and keeps its case', async () => {
      const kept = await createDefect(models, own.testCase);
      const defect = await createDefect(models, own.testCase);
      const res = await as(owner, request(app).delete(`/defects/${defect.id}`));
      expect(res.status).toBe(204);
      expect(await models.Defect.findByPk(defect.id)).toBeNull();
      expect(ids(await list())).toEqual([kept.id]);
      expect(await models.Case.findByPk(own.testCase.id)).not.toBeNull();
    });

    it('needs the developer role', async () => {
      const defect = await createDefect(models, own.testCase);
      const stranger = await createUser(models, 'stranger');
      const reporter = await createUser(models, 'reporter');
      await models.Member.create({ userId: reporter.id, projectId: own.project.id, role: 2 });
      expect((await as(stranger, request(app).delete(`/defects/${defect.id}`))).status).toBe(403);
      expect((await as(reporter, request(app).delete(`/defects/${defect.id}`))).status).toBe(403);
      expect(await models.Defect.findByPk(defect.id)).not.toBeNull();
    });

    it('answers 404 the second time', async () => {
      const defect = await createDefect(models, own.testCase);
      await as(owner, request(app).delete(`/defects/${defect.id}`));
      expect((await as(owner, request(app).delete(`/defects/${defect.id}`))).status).toBe(404);
    });
  });

  it('deletes the defects of a case with the case', async () => {
    const defect = await createDefect(models, own.testCase);
    await own.testCase.destroy();
    expect(await models.Defect.findByPk(defect.id)).toBeNull();
  });
});
