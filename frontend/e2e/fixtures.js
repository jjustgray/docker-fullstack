/* eslint-disable react-hooks/rules-of-hooks */
import process from 'node:process';
import { expect, test as base } from '@playwright/test';
import { LoginPage } from './pages/login.page.js';
import { EmployeesPage } from './pages/employees.page.js';
import { ProjectsPage } from './pages/projects.page.js';

export function getAdminCredentials() {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD must be set in the E2E environment.'
    );
  }

  return { email, password };
}

export const test = base.extend({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  adminLoginResponse: async ({ loginPage }, use) => {
    const { email, password } = getAdminCredentials();
    const response = await loginPage.signIn(email, password);
    expect(response.status()).toBe(200);
    expect((await response.json()).token).toBeTruthy();
    await use(response);
  },
  employeesPage: async ({ page }, use) => {
    await use(new EmployeesPage(page));
  },
  projectsPage: async ({ page }, use) => {
    await use(new ProjectsPage(page));
  },
  loggedInAdmin: async ({ page, adminLoginResponse }, use) => {
    expect(adminLoginResponse.status()).toBe(200);
    await expect(page).toHaveURL(/\/employees$/);
    await use(page);
  },
  adminApi: async ({ loggedInAdmin, adminLoginResponse, playwright }, use) => {
    const token = await loggedInAdmin.evaluate(() =>
      localStorage.getItem('token')
    );
    expect(token).toBeTruthy();

    const api = await playwright.request.newContext({
      baseURL: new URL(adminLoginResponse.url()).origin,
      extraHTTPHeaders: { Authorization: `Bearer ${token}` },
    });
    try {
      await use(api);
    } finally {
      await api.dispose();
    }
  },
});

export { expect };
