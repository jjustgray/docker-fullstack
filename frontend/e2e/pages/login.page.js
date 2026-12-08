import { waitForApiResponse } from '../api-helpers.js';

export class LoginPage {
  constructor(page) {
    this.page = page;
  }

  async signIn(email, password) {
    await this.page.goto('/login');

    const responsePromise = waitForApiResponse(this.page, '/login', 'POST');
    await this.page.getByLabel('Email').fill(email);
    await this.page.getByLabel('Password').fill(password);
    await this.page.getByRole('button', { name: 'Sign in' }).click();

    return responsePromise;
  }
}
