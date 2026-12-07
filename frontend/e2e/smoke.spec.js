import { expect, test } from '@playwright/test';

const adminEmail = 'admin@example.com';
const adminPassword = 'adminpassword';

function waitForApiResponse(page, pathname, method = 'GET') {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === pathname && response.request().method() === method;
  });
}

async function signInAsAdmin(page) {
  await page.goto('/login');

  const loginResponsePromise = waitForApiResponse(page, '/login', 'POST');
  await page.getByLabel('Email').fill(adminEmail);
  await page.getByLabel('Password').fill(adminPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();

  const response = await loginResponsePromise;
  expect(response.status()).toBe(200);
  await expect(page).toHaveURL(/\/employees$/);
  return response;
}

async function getAdminApiContext(page, loginResponse) {
  const token = await page.evaluate(() => localStorage.getItem('token'));
  expect(token).toBeTruthy();

  return {
    apiBaseUrl: new URL(loginResponse.url()).origin,
    headers: { Authorization: `Bearer ${token}` },
  };
}

test('admin can sign in through the UI and reach employees', async ({ page }) => {
  await page.goto('/login');

  const loginResponsePromise = waitForApiResponse(page, '/login', 'POST');
  await page.getByLabel('Email').fill(adminEmail);
  await page.getByLabel('Password').fill(adminPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();

  const response = await loginResponsePromise;
  expect(response.status()).toBe(200);
  expect((await response.json()).token).toBeTruthy();
  await expect(page).toHaveURL(/\/employees$/);
  await expect(page.getByRole('heading', { name: 'Employees' })).toBeVisible();
});

test('invalid credentials show the API error in the UI', async ({ page }) => {
  await page.goto('/login');

  const loginResponsePromise = waitForApiResponse(page, '/login', 'POST');
  await page.getByLabel('Email').fill(adminEmail);
  await page.getByLabel('Password').fill('incorrect-password');
  await page.getByRole('button', { name: 'Sign in' }).click();

  const response = await loginResponsePromise;
  expect(response.status()).toBe(400);
  await expect(
    page.getByText('Неверные учетные данные', { exact: true })
  ).toBeVisible();
});

test('employee list renders data returned by the API', async ({ page }) => {
  const usersResponsePromise = waitForApiResponse(page, '/users');
  await signInAsAdmin(page);

  const response = await usersResponsePromise;
  expect(response.status()).toBe(200);
  const { users } = await response.json();
  expect(Array.isArray(users)).toBe(true);

  await expect(page.getByRole('heading', { name: 'Employees' })).toBeVisible();
  if (users.length > 0) {
    await expect(
      page.getByText(`${users[0].firstName} ${users[0].lastName}`, { exact: true })
    ).toBeVisible();
  } else {
    await expect(page.getByText('No employees found')).toBeVisible();
  }
});

test('projects page renders data returned by the API', async ({ page }) => {
  await signInAsAdmin(page);

  const projectsResponsePromise = waitForApiResponse(page, '/projects');
  await page.getByRole('link', { name: 'Projects' }).click();

  const response = await projectsResponsePromise;
  expect(response.status()).toBe(200);
  const { projects } = await response.json();
  expect(Array.isArray(projects)).toBe(true);

  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
  if (projects.length > 0) {
    await expect(page.getByText(projects[0].name, { exact: true })).toBeVisible();
  } else {
    await expect(page.getByText('No projects found')).toBeVisible();
  }
});

test('profile page renders the authenticated user returned by the API', async ({ page }) => {
  await signInAsAdmin(page);

  const profileResponsePromise = waitForApiResponse(page, '/profile');
  await page.getByRole('link', { name: 'My Profile' }).click();

  const response = await profileResponsePromise;
  expect(response.status()).toBe(200);
  const profile = await response.json();
  expect(profile.id).toBeTruthy();

  await expect(page.getByRole('heading', { name: 'My Profile' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: `${profile.firstName} ${profile.lastName}` })
  ).toBeVisible();
});

test('admin can create a project and assign multiple new employees', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);

  const runId = Date.now();
  const projectName = `E2E Project ${runId}`;
  const createdEmployeeIds = [];
  let projectId;

  const loginResponse = await signInAsAdmin(page);
  const { apiBaseUrl, headers } = await getAdminApiContext(
    page,
    loginResponse
  );

  try {
    await page.getByRole('link', { name: 'Projects' }).click();
    await page.getByRole('heading', { name: 'Projects' }).waitFor({
      state: 'visible',
    });
    await page.getByRole('button', { name: 'Create Project' }).click();

    const createProjectResponsePromise = waitForApiResponse(
      page,
      '/projects',
      'POST'
    );
    const createDialog = page.getByRole('dialog');
    await createDialog.getByLabel('Project Name *').fill(projectName);
    await createDialog
      .getByLabel('Description *')
      .fill('Project created by the UI-to-API smoke test.');
    await createDialog.getByLabel('Wage').fill('50');
    await createDialog
      .getByRole('button', { name: 'Create', exact: true })
      .click();

    const createProjectResponse = await createProjectResponsePromise;
    expect(createProjectResponse.status()).toBe(201);
    const { project } = await createProjectResponse.json();
    projectId = project.id;

    const employees = [
      { firstName: 'E2E', lastName: `Worker ${runId}-1` },
      { firstName: 'E2E', lastName: `Worker ${runId}-2` },
    ];

    for (const [index, employee] of employees.entries()) {
      await page.getByRole('link', { name: 'Employees' }).click();
      await page.getByRole('button', { name: 'Add Employee' }).click();
      await page.getByRole('heading', { name: 'Create New Employee' }).waitFor({
        state: 'visible',
      });

      await page.locator('#firstName').fill(employee.firstName);
      await page.locator('#lastName').fill(employee.lastName);
      await page.locator('#middleName').fill('Smoke');
      await page
        .locator('#email')
        .fill(`e2e-worker-${runId}-${index + 1}@example.com`);
      await page.locator('#password').fill('SmokeTest123');
      await page.locator('#phone').fill(`555-010${index + 1}`);
      await page.locator('#birthDate').fill('1990-01-01');
      await page.locator('#programmingLanguage').fill('JavaScript');
      await page.locator('#country').fill('Canada');
      await page.locator('#bankCard').fill('0000-0000-0000-0000');
      await page.locator('#workingHoursPerWeek').fill('40');
      await page.locator('#githubLink').fill('https://github.com/e2e-smoke');
      await page
        .locator('#linkedinLink')
        .fill('https://linkedin.com/in/e2e-smoke');

      const projectCheckbox = page.locator(`#project-${projectId}`);
      await expect(projectCheckbox).toBeVisible();
      await projectCheckbox.check();

      const createEmployeeResponsePromise = waitForApiResponse(
        page,
        '/users',
        'POST'
      );
      await page.getByRole('button', { name: 'Create Employee' }).click();

      const createEmployeeResponse = await createEmployeeResponsePromise;
      expect(createEmployeeResponse.status()).toBe(201);
      const { user } = await createEmployeeResponse.json();
      createdEmployeeIds.push(user.id);
      expect(user.projects.map((assignedProject) => assignedProject.id)).toContain(
        projectId
      );
    }

    await page.getByRole('link', { name: 'Projects' }).click();
    const searchResponsePromise = waitForApiResponse(page, '/projects');
    await page
      .getByPlaceholder('Search projects by name...')
      .fill(projectName);
    expect((await searchResponsePromise).status()).toBe(200);
    await expect(page.getByText(projectName, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View' })).toHaveCount(1);

    const assignedEmployeesResponsePromise = waitForApiResponse(
      page,
      `/projects/${projectId}/employees`
    );
    await page.getByRole('button', { name: 'View' }).click();
    const assignedEmployeesResponse = await assignedEmployeesResponsePromise;
    expect(assignedEmployeesResponse.status()).toBe(200);
    const { employees: assignedEmployees } =
      await assignedEmployeesResponse.json();
    expect(assignedEmployees.map((employee) => employee.id).sort()).toEqual(
      [...createdEmployeeIds].sort()
    );

    const projectDialog = page.getByRole('dialog');
    await expect(projectDialog.getByText('Assigned Employees')).toBeVisible();
    for (const employee of employees) {
      await expect(
        projectDialog.getByText(`${employee.firstName} ${employee.lastName}`, {
          exact: true,
        })
      ).toBeVisible();
    }
  } finally {
    const cleanupResponses = await Promise.all([
      ...createdEmployeeIds.map((id) =>
        request.delete(`${apiBaseUrl}/users/${id}`, { headers })
      ),
      ...(projectId
        ? [
            request.delete(`${apiBaseUrl}/projects/${projectId}`, {
              headers,
            }),
          ]
        : []),
    ]);
    for (const response of cleanupResponses) {
      expect(response.status()).toBe(200);
    }
  }
});

test('admin can delete a project that exists before the UI action', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);

  const runId = Date.now();
  const projectName = `E2E Delete Project ${runId}`;
  let projectId;
  let projectDeleted = false;

  const loginResponse = await signInAsAdmin(page);
  const { apiBaseUrl, headers } = await getAdminApiContext(
    page,
    loginResponse
  );
  const setupResponse = await request.post(`${apiBaseUrl}/projects`, {
    headers,
    data: {
      name: projectName,
      description: 'Precondition project for the UI deletion smoke test.',
      wage: 50,
      active: true,
    },
  });
  expect(setupResponse.status()).toBe(201);
  const { project } = await setupResponse.json();
  projectId = project.id;

  try {
    await page.getByRole('link', { name: 'Projects' }).click();
    const searchResponsePromise = waitForApiResponse(page, '/projects');
    await page
      .getByPlaceholder('Search projects by name...')
      .fill(projectName);
    expect((await searchResponsePromise).status()).toBe(200);
    await expect(page.getByText(projectName, { exact: true })).toBeVisible();

    const projectDeletedResponsePromise = waitForApiResponse(
      page,
      `/projects/${projectId}`,
      'DELETE'
    );
    const dialogPromise = page.waitForEvent('dialog');
    const deleteClickPromise = page
      .getByRole('button', { name: 'Delete project' })
      .click();
    const confirmation = await dialogPromise;
    expect(confirmation.message()).toBe(
      'Are you sure you want to delete this project?'
    );
    await confirmation.accept();
    await deleteClickPromise;

    const deleteResponse = await projectDeletedResponsePromise;
    expect(deleteResponse.status()).toBe(200);
    projectDeleted = true;
    await expect(page.getByText(projectName, { exact: true })).toHaveCount(0);
    await expect(page.getByText('No projects found')).toBeVisible();
  } finally {
    if (!projectDeleted) {
      const cleanupResponse = await request.delete(
        `${apiBaseUrl}/projects/${projectId}`,
        { headers }
      );
      expect([200, 404]).toContain(cleanupResponse.status());
    }
  }
});
