import { Test, type TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

const HTTP_STATUS_OK = 200;
const HTTP_STATUS_SERVICE_UNAVAILABLE = 503;

interface PrismaStub {
  $connect: () => Promise<void>;
  $disconnect: () => Promise<void>;
  $queryRaw: () => Promise<unknown[]>;
}

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let prismaStub: PrismaStub;

  beforeEach(async () => {
    prismaStub = {
      $connect: () => Promise.resolve(),
      $disconnect: () => Promise.resolve(),
      $queryRaw: () => Promise.resolve([{ '?column?': 1 }]),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('/ (GET)', async () => {
    expect.hasAssertions();
    const response = await request(app.getHttpServer()).get('/').expect(HTTP_STATUS_OK);

    expect(response.text).toBe('Hello World!');
  });

  it('/health/live (GET)', async () => {
    expect.hasAssertions();
    const response = await request(app.getHttpServer()).get('/health/live').expect(HTTP_STATUS_OK);

    expect(response.body).toMatchObject({ status: 'ok' });
  });

  it('/health/ready (GET) when the database is available', async () => {
    expect.hasAssertions();
    const response = await request(app.getHttpServer()).get('/health/ready').expect(HTTP_STATUS_OK);

    expect(response.body).toMatchObject({
      details: { database: { status: 'up' } },
      status: 'ok',
    });
  });

  it('/health/ready (GET) when the database is unavailable', async () => {
    expect.hasAssertions();
    prismaStub.$queryRaw = () => Promise.reject(new Error('database is unavailable'));

    const response = await request(app.getHttpServer())
      .get('/health/ready')
      .expect(HTTP_STATUS_SERVICE_UNAVAILABLE);

    expect(response.body).toMatchObject({
      details: { database: { status: 'down' } },
      status: 'error',
    });
  });
});
