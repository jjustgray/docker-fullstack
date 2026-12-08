const request = require('supertest');
const { expect } = require('chai');
const app = require('../app');
const db = require('../models');

const admin = {
  email: 'smoke-admin@example.com',
  password: 'smoke-admin-password',
};

let adminToken;
let projectId;

describe('API smoke tests', () => {
  before(async () => {
    await db.sequelize.query('DROP SCHEMA IF EXISTS public CASCADE;');
    await db.sequelize.query('CREATE SCHEMA public;');
    await db.sequelize.sync({ force: true });

    const registration = await request(app)
      .post('/register')
      .send({
        ...admin,
        firstName: 'Smoke',
        lastName: 'Admin',
        middleName: 'Test',
        birthDate: '1980-01-01',
        phone: '+1234567890',
        programmingLanguage: 'JavaScript',
        role: 'admin',
        secretWord: process.env.SECRET_WORD,
      });
    expect(registration.status).to.equal(201);
  });

  after(async () => {
    if (projectId) {
      await db.Project.destroy({ where: { id: projectId } });
    }
  });

  it('returns a healthy status', async () => {
    const response = await request(app).get('/health');

    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal({ status: 'ok' });
  });

  it('logs in, lists users, and creates and deletes a project', async () => {
    const loginResponse = await request(app).post('/login').send(admin);

    expect(loginResponse.status).to.equal(200);
    expect(loginResponse.body.token).to.be.a('string').and.not.empty;
    adminToken = loginResponse.body.token;

    const usersResponse = await request(app)
      .get('/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(usersResponse.status).to.equal(200);
    expect(usersResponse.body.users).to.be.an('array');
    expect(usersResponse.body.users.some((user) => user.email === admin.email)).to.be
      .true;

    const projectName = `Smoke project ${Date.now()}`;
    const createResponse = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: projectName,
        description: 'Project used by the API smoke test.',
        wage: 50,
        active: true,
      });

    expect(createResponse.status).to.equal(201);
    expect(createResponse.body.project.name).to.equal(projectName);
    projectId = createResponse.body.project.id;

    const deleteResponse = await request(app)
      .delete(`/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteResponse.status).to.equal(200);

    const getResponse = await request(app)
      .get(`/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getResponse.status).to.equal(404);
  });
});
