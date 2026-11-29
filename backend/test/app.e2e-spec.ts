import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { criarApp } from './helpers/criar-app';

describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    ({ app } = await criarApp());
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  afterEach(async () => {
    await app.close();
  });
});
