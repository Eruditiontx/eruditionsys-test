import { test, expect, request as playwrightRequest, APIRequestContext, Page } from '@playwright/test';

// The List Defects page, the Update Defect page and the Continue Deletion dialog.
// Each browser signs up a user of its own and builds a project with one case and 26 defects
// through the API, so the spec does not depend on what the database already holds.
// (first-user-signup.spec.ts expects to create the first project; with several workers on an
// empty database, run that spec on its own first.)

const PAGE_SIZE = 24;
const DEFECT_COUNT = 26;
const NO_RECORDS = 'No Records Found Matching Your Filter';
const screenshotDir = 'playwright-screenshots/list-defects';

type Seed = {
  token: object;
  projectId: number;
  caseId: number;
  caseTitle: string;
  zedDefectId: number;
};

const defect = {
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

// Docker serves the backend under /api of the frontend; the dev setup runs it on port 8001.
async function findApiUrl(baseURL: string): Promise<string> {
  if (process.env.E2E_API_URL) {
    return process.env.E2E_API_URL;
  }
  const probe = await playwrightRequest.newContext();
  try {
    // the frontend answers any path with a page, so only a JSON answer is the backend
    const response = await probe.get(`${baseURL}/api/health`);
    const isBackend = response.ok() && (response.headers()['content-type'] ?? '').includes('application/json');
    return isBackend ? `${baseURL}/api` : 'http://localhost:8001';
  } catch {
    return 'http://localhost:8001';
  } finally {
    await probe.dispose();
  }
}

async function seed(baseURL: string, browserName: string): Promise<Seed> {
  const apiUrl = await findApiUrl(baseURL);
  const unique = `${browserName}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let api: APIRequestContext = await playwrightRequest.newContext();

  const signup = await api.post(`${apiUrl}/users/signup`, {
    data: { email: `defects-${unique}@example.com`, password: 'password', username: `defects-${unique}` },
  });
  expect(signup.ok()).toBeTruthy();
  const token = await signup.json();
  await api.dispose();
  api = await playwrightRequest.newContext({ extraHTTPHeaders: { Authorization: `Bearer ${token.access_token}` } });

  const send = async (method: 'post' | 'put', path: string, data: object) => {
    const response = await api[method](`${apiUrl}${path}`, { data });
    expect(response.ok(), `${method} ${path}`).toBeTruthy();
    return response.json();
  };

  const project = await send('post', '/projects', { name: `defects ${unique}`, detail: '', isPublic: false });
  const folder = await send('post', `/folders?projectId=${project.id}`, { name: 'folder' });
  const caseTitle = `Login works ${unique}`;
  const testCase = await send('post', `/cases?folderId=${folder.id}`, {
    title: caseTitle,
    state: 0,
    priority: 0,
    type: 0,
    automationStatus: 0,
    template: 0,
  });
  await send('put', `/cases/${testCase.id}`, { testCaseId: 'LOGIN-001' });

  for (let i = 0; i < DEFECT_COUNT - 1; i += 1) {
    await send('post', `/defects?caseId=${testCase.id}`, defect);
  }
  const zed = await send('post', `/defects?caseId=${testCase.id}`, {
    ...defect,
    reporter: 'Zed Shaw',
    status: 'Pending',
    area: 'database',
  });
  await api.dispose();

  return { token, projectId: project.id, caseId: testCase.id, caseTitle, zedDefectId: zed.id };
}

test.describe('List Defects', () => {
  let data: Seed;

  test.beforeAll(async ({ baseURL, browserName }) => {
    data = await seed(baseURL ?? 'http://localhost:8000', browserName);
  });

  test.beforeEach(async ({ page }) => {
    // signed in as the seeded user: the app restores its token from local storage
    await page.addInitScript((token) => {
      window.localStorage.setItem('unittcms-auth-token', JSON.stringify(token));
    }, data.token);
  });

  const listUrl = () => `/en/projects/${data.projectId}/defects`;
  const rows = (page: Page) => page.locator('#tblDefects tbody tr').filter({ has: page.getByRole('link') });
  const searchButton = (page: Page) => page.locator('#btnSearch');
  const resetButton = (page: Page) => page.locator('#btnReset');

  async function search(page: Page, extra: Record<string, string> = {}) {
    await page.locator('#tbxTestCaseId').fill(String(data.caseId));
    for (const [id, value] of Object.entries(extra)) {
      await page.locator(id).fill(value);
    }
    await searchButton(page).click();
  }

  async function expectPagination(page: Page, enabled: { back: boolean; forward: boolean }) {
    for (const id of ['#btnFirstPage', '#btnPreviousPage']) {
      await expect(page.locator(id)).toBeEnabled({ enabled: enabled.back });
    }
    for (const id of ['#btnNextPage', '#btnLastPage']) {
      await expect(page.locator(id)).toBeEnabled({ enabled: enabled.forward });
    }
  }

  test('"List Defects" is the last link of the left navigation on every project page', async ({ page }) => {
    for (const section of ['home', 'folders', 'runs', 'members', 'settings', 'defects']) {
      await page.goto(`/en/projects/${data.projectId}/${section}`);
      const links = page.locator('[id^="navLink-"]');
      await expect(links.last()).toHaveText('List Defects');
      await expect(links.last()).toHaveAttribute('id', 'navLink-defects');
    }

    await page.goto(`/en/projects/${data.projectId}/home`);
    await page.locator('#navLink-defects').click();
    await page.waitForURL(`**${listUrl()}`);
    await expect(page.getByRole('heading', { name: 'List Defects' })).toBeVisible();
  });

  test('Search and Reset follow the Test Case Id box, which takes digits only', async ({ page }) => {
    await page.goto(listUrl());
    await expect(page.locator('#tbxTestCaseId')).toHaveAttribute('placeholder', 'Test Case Id *');
    await expect(searchButton(page)).toBeDisabled();
    await expect(resetButton(page)).toBeDisabled();

    // an optional filter alone does not enable them
    await page.locator('#tbxReporter').fill('Ada');
    await expect(searchButton(page)).toBeDisabled();

    // letters are not accepted
    await page.locator('#tbxTestCaseId').pressSequentially('abc-');
    await expect(page.locator('#tbxTestCaseId')).toHaveValue('');
    await expect(searchButton(page)).toBeDisabled();

    await page.locator('#tbxTestCaseId').pressSequentially('1a2');
    await expect(page.locator('#tbxTestCaseId')).toHaveValue('12');
    await expect(searchButton(page)).toBeEnabled();
    await expect(resetButton(page)).toBeEnabled();

    await page.locator('#tbxTestCaseId').fill('');
    await expect(searchButton(page)).toBeDisabled();
    await expect(resetButton(page)).toBeDisabled();

    await page.locator('#tbxDefectId').pressSequentially('x9y');
    await expect(page.locator('#tbxDefectId')).toHaveValue('9');
    await page.locator('#tbxTestCaseId').pressSequentially('123456789012');
    await expect(page.locator('#tbxTestCaseId')).toHaveValue('1234567890');
  });

  test('the dropdowns are loaded with their lists', async ({ page }) => {
    await page.goto(listUrl());
    const expected: [string, string[]][] = [
      ['Area', ['Frontend', 'Backend', 'Infrastructure', 'Database', 'Other']],
      ['Priority', ['Critical', 'High', 'Medium', 'Low']],
      ['Status', ['Open', 'Closed', 'Pending']],
    ];
    for (const [name, items] of expected) {
      await page.getByRole('button', { name }).click();
      await expect(page.getByRole('option')).toHaveText(items);
      await page.keyboard.press('Escape');
    }
  });

  test('shows 24 rows per page and enables the pagination buttons by page', async ({ page }) => {
    await page.goto(listUrl());
    await search(page);

    await expect(page.locator('#tblDefects thead th')).toHaveText([
      'Test Case Id',
      'Defect Id',
      'Test Case Title',
      'Defect Title',
      'Reporter',
      'Assignee',
      'Status',
    ]);
    await expect(rows(page)).toHaveCount(PAGE_SIZE);
    const firstRow = rows(page).first().locator('td');
    await expect(firstRow.nth(0)).toHaveText(String(data.caseId));
    await expect(firstRow.nth(2)).toHaveText(data.caseTitle);
    await expect(firstRow.nth(3)).toHaveText(defect.defectTitle);
    await expect(firstRow.nth(4)).toHaveText('Ada Lovelace');
    await expect(firstRow.nth(5)).toHaveText('Grace Hopper');
    await expect(firstRow.nth(6)).toHaveText('Open');
    await expect(page.locator('#lblPage')).toHaveText('1 / 2');
    await expectPagination(page, { back: false, forward: true });
    await page.screenshot({ path: `${screenshotDir}/list-defects.png`, fullPage: true });

    await page.locator('#btnNextPage').click();
    await expect(rows(page)).toHaveCount(DEFECT_COUNT - PAGE_SIZE);
    await expect(page.locator('#lblPage')).toHaveText('2 / 2');
    await expectPagination(page, { back: true, forward: false });

    await page.locator('#btnFirstPage').click();
    await expect(rows(page)).toHaveCount(PAGE_SIZE);
    await expectPagination(page, { back: false, forward: true });

    await page.locator('#btnLastPage').click();
    await expect(page.locator('#lblPage')).toHaveText('2 / 2');
    await page.locator('#btnPreviousPage').click();
    await expect(page.locator('#lblPage')).toHaveText('1 / 2');
  });

  test('filters without regard to case and reports an empty result', async ({ page }) => {
    await page.goto(listUrl());
    await search(page, { '#tbxReporter': 'ZED SHAW' });
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first().locator('td').nth(1)).toHaveText(String(data.zedDefectId));
    await expect(page.getByText(NO_RECORDS)).toHaveCount(0);
    await expectPagination(page, { back: false, forward: false });

    await page.getByRole('button', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Closed' }).click();
    await searchButton(page).click();
    await expect(page.getByText(NO_RECORDS)).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
  });

  test('Reset clears the filters and the results and disables both buttons', async ({ page }) => {
    await page.goto(listUrl());
    await page.getByRole('button', { name: 'Area' }).click();
    await page.getByRole('option', { name: 'Database' }).click();
    await search(page, { '#tbxReporter': 'zed shaw', '#tbxBuildVersion': '1.4.2-rc1' });
    await expect(rows(page)).toHaveCount(1);
    await expect(page.locator('#lstArea')).toContainText('Database');

    await resetButton(page).click();
    await expect(rows(page)).toHaveCount(0);
    await expect(page.getByText(NO_RECORDS)).toHaveCount(0);
    await expect(page.locator('#lblPage')).toHaveText('');
    for (const id of ['#tbxTestCaseId', '#tbxDefectId', '#tbxBuildVersion', '#tbxReporter', '#tbxAssignee']) {
      await expect(page.locator(id)).toHaveValue('');
    }
    // the dropdown shows its placeholder again
    await expect(page.locator('#lstArea')).toContainText('Area');
    await expect(page.locator('#lstArea')).not.toContainText('Database');
    await expect(searchButton(page)).toBeDisabled();
    await expect(resetButton(page)).toBeDisabled();
    await expectPagination(page, { back: false, forward: false });
    await expect(page).toHaveURL(new RegExp(`${listUrl()}$`));
  });

  // these change and then delete the "Zed Shaw" defect, so they run in this order
  test.describe.serial('Update Defect', () => {
    async function openZed(page: Page) {
      await page.goto(listUrl());
      await search(page, { '#tbxReporter': 'zed shaw' });
      await expect(rows(page)).toHaveCount(1);
      await rows(page).first().getByRole('link', { name: data.caseTitle }).click();
      await page.waitForURL(`**${listUrl()}/${data.zedDefectId}?**`);
      await expect(page.getByRole('heading', { name: 'Update Defect' })).toBeVisible();
    }

    async function expectZedRecord(page: Page, assignee: string) {
      await expect(page.locator('#tbxDefectTitle')).toHaveValue(defect.defectTitle);
      await expect(page.locator('#tbxSteps')).toHaveValue(defect.defectSteps);
      await expect(page.locator('#tbxReporter')).toHaveValue('Zed Shaw');
      await expect(page.locator('#tbxAssignee')).toHaveValue(assignee);
      await expect(page.locator('#tbxBuildVersion')).toHaveValue(defect.buildVersion);
      await expect(page.locator('#lstSeverity')).toContainText('L2');
      await expect(page.locator('#lstPriority')).toContainText('High');
      await expect(page.locator('#lstStatus')).toContainText('Pending');
      await expect(page.locator('#lstEnvironment')).toContainText('QA');
      await expect(page.getByRole('radio', { name: 'Database' })).toBeChecked();
    }

    test('the title link opens the record, Update saves it, Cancel returns to the same results', async ({ page }) => {
      await openZed(page);
      await expectZedRecord(page, 'Grace Hopper');
      await page.screenshot({ path: `${screenshotDir}/update-defect.png`, fullPage: true });
      await expect(page.getByRole('radio')).toHaveCount(5);

      await page.locator('#tbxDefectTitle').fill('Login button is dead');
      await page.locator('#tbxAssignee').fill('Margaret Hamilton');
      await page.getByRole('radio', { name: 'Other' }).check({ force: true });
      await page.locator('#btnUpdate').click();
      await expect(page.getByText('Defect updated')).toBeVisible();

      await page.locator('#btnCancel').click();
      await page.waitForURL(`**${listUrl()}?**`);
      await expect(page.locator('#tbxReporter')).toHaveValue('zed shaw');
      await expect(rows(page)).toHaveCount(1);
      // the Defect Title column shows the title that was just saved
      await expect(rows(page).first().locator('td').nth(3)).toHaveText('Login button is dead');
      await expect(rows(page).first().locator('td').nth(5)).toHaveText('Margaret Hamilton');

      // the area was saved too
      await rows(page).first().getByRole('link').click();
      await expect(page.getByRole('radio', { name: 'Other' })).toBeChecked();
      await page.locator('#btnClose').click();
      await page.waitForURL(`**${listUrl()}?**`);
      await expect(rows(page)).toHaveCount(1);
    });

    test('Continue Deletion: Cancel and X keep the record, Delete removes it', async ({ page }) => {
      await openZed(page);
      const dialog = page.getByRole('dialog');

      await page.locator('#btnDelete').click();
      await expect(dialog.getByText('Continue Deletion')).toBeVisible();
      await page.screenshot({ path: `${screenshotDir}/continue-deletion.png`, fullPage: true });
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'Update Defect' })).toBeVisible();
      await expect(page.locator('#tbxReporter')).toHaveValue('Zed Shaw');
      await expect(page.locator('#tbxAssignee')).toHaveValue('Margaret Hamilton');

      await page.locator('#btnDelete').click();
      await expect(dialog.getByText('Continue Deletion')).toBeVisible();
      await dialog.getByRole('button', { name: 'Close' }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page.locator('#tbxAssignee')).toHaveValue('Margaret Hamilton');

      // the record is still in the database
      await page.reload();
      await expect(page.locator('#tbxAssignee')).toHaveValue('Margaret Hamilton');

      await page.locator('#btnDelete').click();
      await dialog.getByRole('button', { name: 'Delete' }).click();
      const popup = page.getByText('Record Deleted Successfully');
      await expect(popup).toBeVisible();
      const shownAt = Date.now();

      // back on List Defects, read again: the row is gone
      await page.waitForURL(`**${listUrl()}?**`);
      await expect(page.getByText(NO_RECORDS)).toBeVisible();
      await expect(rows(page)).toHaveCount(0);

      // the popup stays for 3 seconds
      await expect(popup).toBeHidden({ timeout: 6000 });
      const shownFor = Date.now() - shownAt;
      expect(shownFor).toBeGreaterThan(2000);
      expect(shownFor).toBeLessThan(6000);

      await page.locator('#tbxReporter').fill('');
      await searchButton(page).click();
      await expect(page.locator('#lblPage')).toHaveText('1 / 2');
      await page.locator('#btnLastPage').click();
      await expect(rows(page)).toHaveCount(DEFECT_COUNT - 1 - PAGE_SIZE);
    });
  });

  test('X closes List Defects and shows the previous page', async ({ page }) => {
    await page.goto(`/en/projects/${data.projectId}/runs`);
    await page.locator('#navLink-defects').click();
    await page.waitForURL(`**${listUrl()}`);
    await page.locator('#btnClose').click();
    await page.waitForURL(`**/en/projects/${data.projectId}/runs`);
  });
});
