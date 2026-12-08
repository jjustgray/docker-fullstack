import { waitForApiResponse } from '../api-helpers.js';

export class CreateEmployeePage {
  constructor(page) {
    this.page = page;
  }

  async createEmployee(employee, projectName) {
    const fields = {
      'First Name *': employee.firstName,
      'Last Name *': employee.lastName,
      'Middle Name *': 'Smoke',
      'Email *': employee.email,
      'Password *': 'SmokeTest123',
      'Phone *': employee.phone,
      'Birth Date *': '1990-01-01',
      'Programming Language *': 'JavaScript',
      'Country *': 'Canada',
      'Bank Card *': '0000-0000-0000-0000',
      'Working Hours/Week': '40',
      'GitHub Link': 'https://github.com/e2e-smoke',
      'LinkedIn Link': 'https://linkedin.com/in/e2e-smoke',
    };

    for (const [label, value] of Object.entries(fields)) {
      await this.page.getByLabel(label).fill(value);
    }

    const projectCheckbox = this.page.getByLabel(projectName);
    await projectCheckbox.waitFor({ state: 'visible' });
    await projectCheckbox.check();

    const responsePromise = waitForApiResponse(this.page, '/users', 'POST');
    await this.page.getByRole('button', { name: 'Create Employee' }).click();
    return responsePromise;
  }
}
