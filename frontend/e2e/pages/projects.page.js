import { waitForApiResponse } from '../api-helpers.js';

export class ProjectsPage {
  constructor(page) {
    this.page = page;
  }

  heading() {
    return this.page.getByRole('heading', { name: 'Projects' });
  }

  projectName(name) {
    return this.page.getByText(name, { exact: true });
  }

  noProjectsMessage() {
    return this.page.getByText('No projects found');
  }

  async open() {
    const responsePromise = waitForApiResponse(this.page, '/projects');
    await this.page.getByRole('link', { name: 'Projects' }).click();
    return responsePromise;
  }

  async createProject(name) {
    await this.page.getByRole('button', { name: 'Create Project' }).click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByLabel('Project Name *').fill(name);
    await dialog
      .getByLabel('Description *')
      .fill('Project created by the UI-to-API smoke test.');
    await dialog.getByLabel('Wage').fill('50');

    const responsePromise = waitForApiResponse(
      this.page,
      '/projects',
      'POST'
    );
    await dialog.getByRole('button', { name: 'Create', exact: true }).click();
    return responsePromise;
  }

  async search(name) {
    const responsePromise = waitForApiResponse(
      this.page,
      '/projects',
      'GET',
      (url) => url.searchParams.get('search') === name
    );
    await this.page
      .getByPlaceholder('Search projects by name...')
      .fill(name);
    return responsePromise;
  }

  viewButton() {
    return this.page.getByRole('button', { name: 'View' });
  }

  async assignedEmployees(projectId) {
    const responsePromise = waitForApiResponse(
      this.page,
      `/projects/${projectId}/employees`
    );
    await this.viewButton().click();
    return responsePromise;
  }

  projectDialog() {
    return this.page.getByRole('dialog');
  }

  async deleteProject(projectId) {
    const responsePromise = waitForApiResponse(
      this.page,
      `/projects/${projectId}`,
      'DELETE'
    );
    const dialogPromise = this.page.waitForEvent('dialog');
    const clickPromise = this.page
      .getByRole('button', { name: 'Delete project' })
      .click();
    const confirmation = await dialogPromise;
    if (confirmation.message() !== 'Are you sure you want to delete this project?') {
      throw new Error(`Unexpected delete confirmation: ${confirmation.message()}`);
    }
    await confirmation.accept();
    await clickPromise;
    return responsePromise;
  }
}
