import { getAdminCredentials, test, expect } from './fixtures.js';
import { waitForApiResponse } from './api-helpers.js';

test('admin can sign in through the UI and reach employees', async ({
  loggedInAdmin,
  employeesPage,
}) => {
  await expect(loggedInAdmin).toHaveURL(/\/employees$/);
  await expect(employeesPage.heading()).toBeVisible();
});

test('invalid credentials show the API error in the UI', async ({
  loginPage,
  page,
}) => {
  const { email } = getAdminCredentials();
  const response = await loginPage.signIn(email, 'incorrect-password');
  expect(response.status()).toBe(400);
  // The message means "Invalid credentials."
  await expect(
    page.getByText('Неверные учетные данные', { exact: true })
  ).toBeVisible();
});

test('employee list renders data returned by the API', async ({
  loggedInAdmin,
  employeesPage,
  adminApi,
}) => {
  await expect(loggedInAdmin).toHaveURL(/\/employees$/);
  const response = await adminApi.get('/users');
  expect(response.status()).toBe(200);
  const { users } = await response.json();
  expect(Array.isArray(users)).toBe(true);

  await expect(employeesPage.heading()).toBeVisible();
  if (users.length > 0) {
    await expect(
      employeesPage.employeeName(users[0].firstName, users[0].lastName)
    ).toBeVisible();
  } else {
    await expect(employeesPage.noEmployeesMessage()).toBeVisible();
  }
});

test('projects page renders data returned by the API', async ({
  loggedInAdmin,
  projectsPage,
}) => {
  await expect(loggedInAdmin).toHaveURL(/\/employees$/);
  const response = await projectsPage.open();
  expect(response.status()).toBe(200);
  const { projects } = await response.json();
  expect(Array.isArray(projects)).toBe(true);

  await expect(projectsPage.heading()).toBeVisible();
  if (projects.length > 0) {
    await expect(projectsPage.projectName(projects[0].name)).toBeVisible();
  } else {
    await expect(projectsPage.noProjectsMessage()).toBeVisible();
  }
});

test('profile page renders the authenticated user returned by the API', async ({
  loggedInAdmin,
  page,
}) => {
  await expect(loggedInAdmin).toHaveURL(/\/employees$/);
  const profileResponsePromise = waitForApiResponse(page, '/profile');
  await page.getByRole('link', { name: 'My Profile' }).click();

  const response = await profileResponsePromise;
  expect(response.status()).toBe(200);
  const profile = await response.json();
  expect(profile.id).toBeTruthy();

  await expect(page.getByRole('heading', { name: 'My Profile' })).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: `${profile.firstName} ${profile.lastName}`,
    })
  ).toBeVisible();
});

test('admin can create a project and assign multiple new employees', async ({
  loggedInAdmin,
  adminApi,
  employeesPage,
  projectsPage,
}) => {
  test.setTimeout(60_000);

  const runId = Date.now();
  const projectName = `E2E Project ${runId}`;
  const createdEmployeeIds = [];
  let projectId;

  await expect(loggedInAdmin).toHaveURL(/\/employees$/);
  try {
    const projectsResponse = await projectsPage.open();
    expect(projectsResponse.status()).toBe(200);
    await expect(projectsPage.heading()).toBeVisible();

    const createProjectResponse = await projectsPage.createProject(projectName);
    expect(createProjectResponse.status()).toBe(201);
    const { project } = await createProjectResponse.json();
    projectId = project.id;

    const employees = [
      { firstName: 'E2E', lastName: `Worker ${runId}-1` },
      { firstName: 'E2E', lastName: `Worker ${runId}-2` },
    ];

    for (const [index, employee] of employees.entries()) {
      employee.email = `e2e-worker-${runId}-${index + 1}@example.com`;
      employee.phone = `555-010${index + 1}`;
      const createEmployeePage = await employeesPage.openCreateEmployee();
      const response = await createEmployeePage.createEmployee(
        employee,
        projectName
      );
      expect(response.status()).toBe(201);
      const { user } = await response.json();
      createdEmployeeIds.push(user.id);
      expect(user.projects.map((assignedProject) => assignedProject.id)).toContain(
        projectId
      );
    }

    await projectsPage.open();
    const searchResponse = await projectsPage.search(projectName);
    expect(searchResponse.status()).toBe(200);
    await expect(projectsPage.projectName(projectName)).toBeVisible();
    await expect(projectsPage.viewButton()).toHaveCount(1);

    const assignedEmployeesResponse =
      await projectsPage.assignedEmployees(projectId);
    expect(assignedEmployeesResponse.status()).toBe(200);
    const { employees: assignedEmployees } =
      await assignedEmployeesResponse.json();
    expect(assignedEmployees.map((employee) => employee.id).sort()).toEqual(
      [...createdEmployeeIds].sort()
    );

    const projectDialog = projectsPage.projectDialog();
    await expect(projectDialog.getByText('Assigned Employees')).toBeVisible();
    for (const employee of employees) {
      await expect(
        projectDialog.getByText(`${employee.firstName} ${employee.lastName}`, {
          exact: true,
        })
      ).toBeVisible();
    }
  } finally {
    await Promise.all([
      ...createdEmployeeIds.map((id) =>
        logCleanupFailure(`employee ${id}`, adminApi.delete(`/users/${id}`))
      ),
      ...(projectId
        ? [
            logCleanupFailure(
              `project ${projectId}`,
              adminApi.delete(`/projects/${projectId}`)
            ),
          ]
        : []),
    ]);
  }
});

test('admin can delete a project that exists before the UI action', async ({
  loggedInAdmin,
  adminApi,
  projectsPage,
}) => {
  test.setTimeout(60_000);

  const runId = Date.now();
  const projectName = `E2E Delete Project ${runId}`;
  let projectId;
  let projectDeleted = false;

  await expect(loggedInAdmin).toHaveURL(/\/employees$/);
  const setupResponse = await adminApi.post('/projects', {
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
    await projectsPage.open();
    const searchResponse = await projectsPage.search(projectName);
    expect(searchResponse.status()).toBe(200);
    await expect(projectsPage.projectName(projectName)).toBeVisible();

    const deleteResponse = await projectsPage.deleteProject(projectId);
    expect(deleteResponse.status()).toBe(200);
    projectDeleted = true;
    await expect(projectsPage.projectName(projectName)).toHaveCount(0);
    await expect(projectsPage.noProjectsMessage()).toBeVisible();
  } finally {
    if (!projectDeleted) {
      await logCleanupFailure(
        `project ${projectId}`,
        adminApi.delete(`/projects/${projectId}`),
        [200, 404]
      );
    }
  }
});

async function logCleanupFailure(resource, requestPromise, expectedStatuses = [200]) {
  try {
    const response = await requestPromise;
    if (!expectedStatuses.includes(response.status())) {
      console.error(
        `Cleanup failed for ${resource}: received HTTP ${response.status()}.`
      );
    }
  } catch (error) {
    console.error(`Cleanup request failed for ${resource}:`, error);
  }
}
