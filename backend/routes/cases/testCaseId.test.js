import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { createTestDatabase, bearerFor } from '../../testUtils/database.js';
import { defineModels, createUser, createCase, createProject } from '../../testUtils/fixtures.js';
import casesEditRoute from './edit.js';
import casesEditTestCaseIdRoute from './editTestCaseId.js';
import casesCloneRoute from './clone.js';

describe('test case ID', () => {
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
    app.use('/cases', casesEditTestCaseIdRoute(sequelize));
  });

  beforeEach(async () => {
    owner = await createUser(models, 'owner');
    own = await createProject(models, owner);
  });

  const as = (user) => bearerFor(user.id);
  const updateCase = (testCase, body, user = owner) =>
    request(app).put(`/cases/${testCase.id}`).set('Authorization', as(user)).send(body);
  const editId = (testCase, testCaseId, user = owner) =>
    request(app).put(`/cases/${testCase.id}/testcaseid`).set('Authorization', as(user)).send({ testCaseId });
  const storedId = async (testCase) => (await models.Case.findByPk(testCase.id)).testCaseId;

  describe('PUT /cases/:caseId', () => {
    it('refuses to save a case that has no ID without one', async () => {
      const res = await updateCase(own.testCase, { title: 'renamed' });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Test case ID is required');
      expect((await models.Case.findByPk(own.testCase.id)).title).toBe('case');
    });

    it.each([
      ['', 'Test case ID is required'],
      ['AB -1', 'Test case ID must not contain spaces'],
      ['LOGIN001', "Test case ID must contain a '-'"],
      ['ABCDEFGH-1234', 'Test case ID must be at most 12 characters'],
    ])('rejects the ID %j', async (testCaseId, error) => {
      const res = await updateCase(own.testCase, { title: 'renamed', testCaseId });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe(error);
      expect(await storedId(own.testCase)).toBeNull();
    });

    it('saves the first ID together with the case', async () => {
      const res = await updateCase(own.testCase, { title: 'renamed', testCaseId: 'LOGIN-001' });
      expect(res.status).toBe(200);
      expect(res.body.testCaseId).toBe('LOGIN-001');
      expect(res.body.title).toBe('renamed');
      expect(await storedId(own.testCase)).toBe('LOGIN-001');
    });

    it('does not change an ID that is already saved', async () => {
      await updateCase(own.testCase, { testCaseId: 'LOGIN-001' });
      const res = await updateCase(own.testCase, { title: 'renamed', testCaseId: 'LOGIN-002' });
      expect(res.status).toBe(200);
      expect(res.body.title).toBe('renamed');
      expect(await storedId(own.testCase)).toBe('LOGIN-001');
    });

    it('saves other fields without an ID in the body once the case has one', async () => {
      await updateCase(own.testCase, { testCaseId: 'LOGIN-001' });
      const res = await updateCase(own.testCase, { title: 'renamed' });
      expect(res.status).toBe(200);
      expect(await storedId(own.testCase)).toBe('LOGIN-001');
    });

    it('rejects an ID another case of the project has', async () => {
      const second = await createCase(models, own.otherFolder, 'second');
      await updateCase(own.testCase, { testCaseId: 'LOGIN-001' });
      const res = await updateCase(second, { testCaseId: 'LOGIN-001' });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Test case ID must be unique');
      expect(await storedId(second)).toBeNull();
    });

    it('accepts an ID that a case of another project has', async () => {
      const other = await createProject(models, owner);
      await updateCase(own.testCase, { testCaseId: 'LOGIN-001' });
      const res = await updateCase(other.testCase, { testCaseId: 'LOGIN-001' });
      expect(res.status).toBe(200);
      expect(await storedId(other.testCase)).toBe('LOGIN-001');
    });
  });

  describe('PUT /cases/:caseId/testcaseid', () => {
    beforeEach(async () => {
      await updateCase(own.testCase, { testCaseId: 'LOGIN-001' });
    });

    it('changes the ID', async () => {
      const res = await editId(own.testCase, 'LOGIN-002');
      expect(res.status).toBe(200);
      expect(res.body.testCaseId).toBe('LOGIN-002');
      expect(await storedId(own.testCase)).toBe('LOGIN-002');
    });

    it('accepts the ID the case already has', async () => {
      const res = await editId(own.testCase, 'LOGIN-001');
      expect(res.status).toBe(200);
    });

    it.each([
      [undefined, 'Test case ID is required'],
      ['', 'Test case ID is required'],
      ['LOGIN 002', 'Test case ID must not contain spaces'],
      ['LOGIN002', "Test case ID must contain a '-'"],
      ['ABCDEFGH-1234', 'Test case ID must be at most 12 characters'],
    ])('rejects the ID %j', async (testCaseId, error) => {
      const res = await editId(own.testCase, testCaseId);
      expect(res.status).toBe(400);
      expect(res.body.error).toBe(error);
      expect(await storedId(own.testCase)).toBe('LOGIN-001');
    });

    it('rejects an ID another case of the project has', async () => {
      const second = await createCase(models, own.folder, 'second');
      await updateCase(second, { testCaseId: 'LOGIN-002' });
      const res = await editId(second, 'LOGIN-001');
      expect(res.status).toBe(409);
      expect(await storedId(second)).toBe('LOGIN-002');
    });

    it('is refused for a reporter', async () => {
      const reporter = await createUser(models, 'reporter');
      await models.Member.create({ userId: reporter.id, projectId: own.project.id, role: 2 });
      const res = await editId(own.testCase, 'LOGIN-002', reporter);
      expect(res.status).toBe(403);
      expect(await storedId(own.testCase)).toBe('LOGIN-001');
    });

    it('is refused for a user outside the project', async () => {
      const stranger = await createUser(models, 'stranger');
      const res = await editId(own.testCase, 'LOGIN-002', stranger);
      expect(res.status).toBe(403);
    });

    it('is refused without a token', async () => {
      const res = await request(app).put(`/cases/${own.testCase.id}/testcaseid`).send({ testCaseId: 'LOGIN-002' });
      expect(res.status).toBe(401);
    });
  });

  describe('POST /cases/clone', () => {
    it('leaves the copy without an ID', async () => {
      await updateCase(own.testCase, { testCaseId: 'LOGIN-001' });
      const res = await request(app)
        .post('/cases/clone')
        .query({ projectId: own.project.id })
        .set('Authorization', as(owner))
        .send({ caseIds: [own.testCase.id], targetFolderId: own.otherFolder.id });
      expect(res.status).toBe(200);
      const copies = await models.Case.findAll({ where: { folderId: own.otherFolder.id } });
      expect(copies).toHaveLength(1);
      expect(copies[0].testCaseId).toBeNull();
      expect(await storedId(own.testCase)).toBe('LOGIN-001');
    });
  });
});
