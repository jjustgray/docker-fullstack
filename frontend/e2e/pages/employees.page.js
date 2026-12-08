import { CreateEmployeePage } from './create-employee.page.js';

export class EmployeesPage {
  constructor(page) {
    this.page = page;
  }

  heading() {
    return this.page.getByRole('heading', { name: 'Employees' });
  }

  employeeName(firstName, lastName) {
    return this.page.getByText(`${firstName} ${lastName}`, { exact: true });
  }

  noEmployeesMessage() {
    return this.page.getByText('No employees found');
  }

  async openCreateEmployee() {
    await this.page.getByRole('link', { name: 'Employees' }).click();
    await this.page.getByRole('button', { name: 'Add Employee' }).click();
    await this.page
      .getByRole('heading', { name: 'Create New Employee' })
      .waitFor({ state: 'visible' });

    return new CreateEmployeePage(this.page);
  }
}
