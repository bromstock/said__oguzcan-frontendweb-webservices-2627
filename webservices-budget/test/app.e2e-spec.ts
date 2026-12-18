import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { eq, inArray, or } from 'drizzle-orm';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureHttpApplication } from '../src/auth/configure-http';
import { configureSwagger } from '../src/swagger';
import { DrizzleService } from '../src/drizzle/drizzle.service';
import {
  buildComponents,
  builds,
  categories,
  components,
  users,
  verification,
} from '../src/drizzle/schema';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let runId: string | undefined;
  let emailLogSpy: jest.SpyInstance | undefined;

  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.BETTER_AUTH_SECRET =
      'e2e-only-secret-with-at-least-thirty-two-characters';
    process.env.BETTER_AUTH_URL = 'http://localhost:3000';
    process.env.BETTER_AUTH_TRUSTED_ORIGINS = 'http://localhost:5173';
    process.env.GOOGLE_CLIENT_ID = 'e2e-google-client';
    process.env.GOOGLE_CLIENT_SECRET = 'e2e-google-secret';
    process.env.APPLE_CLIENT_ID = 'e2e-apple-client';
    process.env.APPLE_CLIENT_SECRET = 'e2e-apple-secret';
    process.env.MICROSOFT_CLIENT_ID = 'e2e-microsoft-client';
    process.env.MICROSOFT_CLIENT_SECRET = 'e2e-microsoft-secret';
  });

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication({ bodyParser: false });
    configureHttpApplication(app);
    configureSwagger(app);
    await app.init();
  });

  it('exposes Swagger UI and the OpenAPI document', async () => {
    const document = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(document.body.paths).toHaveProperty('/api/builds');
    expect(document.body.paths).toHaveProperty('/api/users/me');
    expect(document.body.paths).toHaveProperty('/api/users/{userId}');
    expect(document.body.paths['/api/builds'].get.security).toContainEqual({
      'session-cookie': [],
    });
    expect(
      document.body.paths['/api/builds/{buildId}'].get.responses['200']
        .content['application/json'].schema.$ref,
    ).toBe('#/components/schemas/BuildListItemDto');
    await request(app.getHttpServer()).get('/api/docs').expect(200);
  });

  it('exposes the Better Auth health endpoint', () => {
    return request(app.getHttpServer())
      .get('/api/auth/ok')
      .expect(200)
      .expect({ ok: true });
  });

  it('exposes the Better Auth OpenAPI reference and schema', async () => {
    await request(app.getHttpServer()).get('/api/auth/reference').expect(200);

    const schema = await request(app.getHttpServer())
      .get('/api/auth/open-api/generate-schema')
      .expect(200);

    expect(schema.body.openapi).toBe('3.1.1');
    expect(Object.keys(schema.body.paths)).not.toHaveLength(0);
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/api')
      .expect(200)
      .expect('sup g!');
  });

  it('requires a signed-in user for protected write routes', async () => {
    await request(app.getHttpServer()).get('/api/builds').expect(401);
    await request(app.getHttpServer())
      .post('/api/builds')
      .send({})
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/components')
      .send({ name: 'Unauthenticated component' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/categories')
      .send({ name: 'Unauthenticated category' })
      .expect(401);
    await request(app.getHttpServer()).delete('/api/users/me').expect(401);
    await request(app.getHttpServer())
      .delete('/api/users/some-user-id')
      .expect(401);
  });

  it('supports the build, component, category, and user API flow', async () => {
    const testRunId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    runId = testRunId;
    emailLogSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
    const ownerAgent = request.agent(app.getHttpServer());
    const owner = await signUpAndAuthenticate(
      ownerAgent,
      emailLogSpy,
      `builder-${testRunId}`,
      `builder-${testRunId}@example.test`,
    );
    expect(owner.id).toEqual(expect.any(String));
    expect(owner.name).toBe(`builder-${testRunId}`);
    expect(owner.role).toBe('user');
    expect(owner.password).toBeUndefined();
    expect(owner.password_hash).toBeUndefined();

    const otherAgent = request.agent(app.getHttpServer());
    const otherUser = await signUpAndAuthenticate(
      otherAgent,
      emailLogSpy,
      `other-builder-${testRunId}`,
      `other-builder-${testRunId}@example.test`,
    );

    const adminAgent = request.agent(app.getHttpServer());
    const adminUser = await signUpAndAuthenticate(
      adminAgent,
      emailLogSpy,
      `admin-${testRunId}`,
      `admin-${testRunId}@example.test`,
    );
    expect(adminUser.role).toBe('user');
    await app
      .get(DrizzleService)
      .db.update(users)
      .set({ role: 'admin' })
      .where(eq(users.id, adminUser.id));

    await ownerAgent
      .post('/api/categories')
      .send({ name: `Unauthorized category ${testRunId}` })
      .expect(403);
    const categoryResponse = await adminAgent
      .post('/api/categories')
      .send({ name: `Processor ${testRunId}`, description: 'CPUs' })
      .expect(201);
    const categoryId = categoryResponse.body.category_id as number;
    await adminAgent
      .post('/api/categories')
      .send({ name: `pROCESSOR ${testRunId}` })
      .expect(409);
    const buildCategoryResponse = await adminAgent
      .post('/api/categories')
      .send({
        name: `Workstation ${testRunId}`,
        description: 'Build category',
      })
      .expect(201);
    const buildCategoryId = buildCategoryResponse.body.category_id as number;
    const gamingCategoryResponse = await adminAgent
      .post('/api/categories')
      .send({ name: `Gaming ${testRunId}` })
      .expect(201);
    const gamingCategoryId = gamingCategoryResponse.body.category_id as number;

    await ownerAgent.delete(`/api/users/${otherUser.id}`).expect(403);

    await ownerAgent
      .post('/api/components')
      .send({ name: `Unauthorized CPU ${testRunId}` })
      .expect(403);

    const componentResponse = await adminAgent
      .post('/api/components')
      .send({
        name: `Example CPU ${testRunId}`,
        manufacturer: `Brand-${testRunId}`,
        form_factor: `Socket-${testRunId}`,
        category_id: categoryId,
        price: 250,
        created_by: otherUser.id,
      })
      .expect(201);
    const componentId = componentResponse.body.component_id as number;
    expect(componentResponse.body.created_by).toBe(adminUser.id);

    const secondComponentResponse = await adminAgent
      .post('/api/components')
      .send({ name: `Second CPU ${testRunId}`, category_id: categoryId })
      .expect(201);
    const secondComponentId = secondComponentResponse.body
      .component_id as number;

    const otherBuildResponse = await otherAgent
      .post('/api/builds')
      .send({
        name: `Other workstation ${testRunId}`,
        user_id: owner.id,
        category_ids: [categoryId],
        components: [{ component_id: componentId, quantity: 1 }],
      })
      .expect(201);
    const otherBuildId = otherBuildResponse.body.build_id as number;
    expect(otherBuildResponse.body.user.id).toBe(otherUser.id);

    const buildResponse = await ownerAgent
      .post('/api/builds')
      .send({
        name: `Workstation ${testRunId}`,
        user_id: otherUser.id,
        category_ids: [buildCategoryId, gamingCategoryId],
        components: [{ component_id: componentId, quantity: 1 }],
      })
      .expect(201);
    const buildId = buildResponse.body.build_id as number;
    expect(buildResponse.body.user.id).toBe(owner.id);
    expect(buildResponse.body.user).not.toHaveProperty('password_hash');
    expect(buildResponse.body.components).toHaveLength(1);
    expect(
      buildResponse.body.categories.map(
        (category: { category_id: number }) => category.category_id,
      ),
    ).toEqual(expect.arrayContaining([buildCategoryId, gamingCategoryId]));
    await ownerAgent
      .put(`/api/builds/${buildId}`)
      .send({ user_id: otherUser.id })
      .expect(400);
    await ownerAgent
      .get(`/api/builds/${buildId}`)
      .expect(200)
      .expect(({ body }) => expect(body.user.id).toBe(owner.id));

    const relatedBuildResponse = await ownerAgent
      .post('/api/builds')
      .send({
        name: `Another workstation ${testRunId}`,
        category_ids: [categoryId, gamingCategoryId],
        components: [{ component_id: secondComponentId, quantity: 2 }],
      })
      .expect(201);
    const relatedBuildId = relatedBuildResponse.body.build_id as number;
    await ownerAgent
      .post('/api/builds')
      .send({
        name: `Uncategorized ${testRunId}`,
        category_ids: [],
        components: [{ component_id: secondComponentId, quantity: 1 }],
      })
      .expect(400);

    await ownerAgent
      .get('/api/builds')
      .expect(200)
      .expect(({ body }) =>
        expect(
          body.items.map((build: { build_id: number }) => build.build_id),
        ).toEqual(expect.arrayContaining([buildId, relatedBuildId])),
      );
    await ownerAgent
      .get('/api/builds')
      .query({ search: `Another workstation ${testRunId}` })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toHaveLength(1);
        expect(body.items[0].build_id).toBe(relatedBuildId);
      });
    await ownerAgent
      .get('/api/builds')
      .query({ search: testRunId, page: 2, pageSize: 1 })
      .expect(200)
      .expect(({ body }) => {
        expect(body.page).toBe(2);
        expect(body.pageSize).toBe(1);
        expect(body.total).toBe(2);
        expect(body.totalPages).toBe(2);
        expect(body.items).toHaveLength(1);
        expect(body.items[0].build_id).toBe(relatedBuildId);
      });
    await ownerAgent
      .get(`/api/builds/${buildId}`)
      .expect(200)
      .expect(({ body }) => expect(body.name).toBe(`Workstation ${testRunId}`));
    await ownerAgent.get(`/api/builds/${otherBuildId}`).expect(404);
    await ownerAgent
      .put(`/api/builds/${otherBuildId}`)
      .send({ name: 'Attempt to edit another build' })
      .expect(404);
    await ownerAgent.delete(`/api/builds/${otherBuildId}`).expect(404);
    await ownerAgent
      .get(`/api/builds/${buildId}/components`)
      .expect(200)
      .expect(({ body }) => expect(body[0].quantity).toBe(1));
    await ownerAgent
      .get(`/api/builds/${buildId}/categories`)
      .expect(200)
      .expect(({ body }) => {
        const relatedBuildIds = body.map(
          (build: { build_id: number }) => build.build_id,
        );
        expect(relatedBuildIds).toContain(relatedBuildId);
        expect(relatedBuildIds).not.toContain(otherBuildId);
      });
    await adminAgent
      .get('/api/builds')
      .query({ search: testRunId, pageSize: 100 })
      .expect(200)
      .expect(({ body }) => {
        expect(body.total).toBe(3);
        expect(
          body.items.map((build: { build_id: number }) => build.build_id),
        ).toEqual(
          expect.arrayContaining([buildId, relatedBuildId, otherBuildId]),
        );
      });
    await adminAgent
      .get(`/api/builds/${otherBuildId}`)
      .expect(200)
      .expect(({ body }) => expect(body.build_id).toBe(otherBuildId));
    await adminAgent
      .put(`/api/builds/${otherBuildId}`)
      .send({ name: `Admin updated ${testRunId}` })
      .expect(200)
      .expect(({ body }) => expect(body.user.id).toBe(otherUser.id));
    await adminAgent.delete(`/api/builds/${otherBuildId}`).expect(204);
    await request(app.getHttpServer())
      .get('/api/components')
      .expect(200)
      .expect(({ body }) =>
        expect(
          body.items.map(
            (component: { component_id: number }) => component.component_id,
          ),
        ).toEqual(expect.arrayContaining([componentId, secondComponentId])),
      );
    await request(app.getHttpServer())
      .get('/api/components')
      .query({ search: `Brand-${testRunId}` })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toHaveLength(1);
        expect(body.items[0].component_id).toBe(componentId);
      });
    await request(app.getHttpServer())
      .get('/api/components')
      .query({ search: `Socket-${testRunId}` })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toHaveLength(1);
        expect(body.items[0].component_id).toBe(componentId);
      });
    await request(app.getHttpServer())
      .get('/api/components')
      .query({ search: testRunId, page: 2, pageSize: 1 })
      .expect(200)
      .expect(({ body }) => {
        expect(body.page).toBe(2);
        expect(body.pageSize).toBe(1);
        expect(body.total).toBe(2);
        expect(body.totalPages).toBe(2);
        expect(body.items).toHaveLength(1);
        expect(body.items[0].component_id).toBe(secondComponentId);
      });
    await request(app.getHttpServer())
      .get(`/api/components/${componentId}`)
      .expect(200)
      .expect(({ body }) => expect(body.name).toBe(`Example CPU ${runId}`));
    await request(app.getHttpServer())
      .get('/api/categories')
      .expect(200)
      .expect(({ body }) =>
        expect(
          body.items.map(
            (category: { category_id: number }) => category.category_id,
          ),
        ).toContain(categoryId),
      );
    await request(app.getHttpServer())
      .get('/api/categories')
      .query({ search: `processor ${testRunId}` })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toHaveLength(1);
        expect(body.items[0].category_id).toBe(categoryId);
        expect(body.items[0].components).toHaveLength(2);
      });
    await request(app.getHttpServer())
      .get('/api/categories')
      .query({ search: testRunId, page: 2, pageSize: 2 })
      .expect(200)
      .expect(({ body }) => {
        expect(body.page).toBe(2);
        expect(body.pageSize).toBe(2);
        expect(body.total).toBe(3);
        expect(body.totalPages).toBe(2);
        expect(body.items).toHaveLength(1);
      });
    await request(app.getHttpServer())
      .get('/api/categories')
      .query({ pageSize: 101 })
      .expect(400);
    await request(app.getHttpServer())
      .get(`/api/categories/${categoryId}/components`)
      .expect(200)
      .expect(({ body }) => expect(body).toHaveLength(2));

    await ownerAgent
      .post(`/api/builds/${buildId}/components/${secondComponentId}`)
      .send({ quantity: 3 })
      .expect(201);
    await ownerAgent
      .put(`/api/builds/${buildId}/components/${secondComponentId}`)
      .send({ quantity: 4 })
      .expect(200)
      .expect(({ body }) => expect(body.quantity).toBe(4));
    await ownerAgent
      .put(`/api/builds/${buildId}`)
      .send({ name: 'Updated workstation' })
      .expect(200)
      .expect(({ body }) =>
        expect(
          body.categories.map(
            (category: { category_id: number }) => category.category_id,
          ),
        ).toEqual(expect.arrayContaining([buildCategoryId, gamingCategoryId])),
      );
    await ownerAgent
      .put(`/api/builds/${buildId}`)
      .send({
        category_ids: [buildCategoryId],
      })
      .expect(200)
      .expect(({ body }) => {
        expect(
          body.categories.map(
            (category: { category_id: number }) => category.category_id,
          ),
        ).toEqual([buildCategoryId]);
      });
    await ownerAgent
      .delete(`/api/builds/${buildId}/components/${secondComponentId}`)
      .expect(204);
    await ownerAgent
      .delete(`/api/builds/${buildId}/components/${componentId}`)
      .expect(400);
    await ownerAgent
      .delete(`/api/builds/${relatedBuildId}`)
      .expect(204);

    await adminAgent.delete('/api/users/missing-user').expect(404);
    await adminAgent
      .delete(`/api/users/${adminUser.id}`)
      .expect(400);
    await adminAgent
      .delete('/api/users/me')
      .send({ password: 'test-password-123' })
      .expect(409);
    await adminAgent.delete(`/api/users/${otherUser.id}`).expect(204);
    await otherAgent.get('/api/builds').expect(401);

    await ownerAgent
      .delete('/api/users/me')
      .send({ password: 'test-password-123' })
      .expect(204);
    await ownerAgent.get('/api/builds').expect(401);
  });

  afterEach(async () => {
    try {
      if (runId) {
        await cleanupTestData(app.get(DrizzleService).db, runId);
      }
    } finally {
      runId = undefined;
      emailLogSpy?.mockRestore();
      emailLogSpy = undefined;
      await app.close();
    }
  });
});

async function cleanupTestData(
  db: DrizzleService['db'],
  runId: string,
): Promise<void> {
  const [testUsers, testCategories, testComponents] = await Promise.all([
    db
      .select({ id: users.id })
      .from(users)
      .where(
        or(
          eq(users.name, `builder-${runId}`),
          eq(users.email, `builder-${runId}@example.test`),
          eq(users.name, `other-builder-${runId}`),
          eq(users.email, `other-builder-${runId}@example.test`),
          eq(users.name, `admin-${runId}`),
          eq(users.email, `admin-${runId}@example.test`),
        ),
      ),
    db
      .select({ category_id: categories.category_id })
      .from(categories)
      .where(
        inArray(categories.name, [
          `Processor ${runId}`,
          `Workstation ${runId}`,
          `Gaming ${runId}`,
        ]),
      ),
    db
      .select({ component_id: components.component_id })
      .from(components)
      .where(
        inArray(components.name, [
          `Example CPU ${runId}`,
          `Second CPU ${runId}`,
        ]),
      ),
  ]);
  const userIds = testUsers.map(({ id }) => id);
  const componentIds = testComponents.map(({ component_id }) => component_id);
  const testBuilds = userIds.length
    ? await db
        .select({ build_id: builds.build_id })
        .from(builds)
        .where(inArray(builds.user_id, userIds))
    : [];
  const buildIds = testBuilds.map(({ build_id }) => build_id);
  const categoryIds = testCategories.map(({ category_id }) => category_id);

  if (buildIds.length) {
    await db
      .delete(buildComponents)
      .where(inArray(buildComponents.build_id, buildIds));
    await db.delete(builds).where(inArray(builds.build_id, buildIds));
  }
  if (componentIds.length) {
    await db
      .delete(buildComponents)
      .where(inArray(buildComponents.component_id, componentIds));
    await db
      .delete(components)
      .where(inArray(components.component_id, componentIds));
  }
  if (categoryIds.length) {
    await db
      .delete(categories)
      .where(inArray(categories.category_id, categoryIds));
  }
  if (userIds.length) {
    await db
      .delete(verification)
      .where(
        inArray(verification.identifier, [
          `builder-${runId}@example.test`,
          `other-builder-${runId}@example.test`,
          `admin-${runId}@example.test`,
        ]),
      );
    await db.delete(users).where(inArray(users.id, userIds));
  }
}

async function signUpAndAuthenticate(
  client: ReturnType<typeof request.agent>,
  emailLogSpy: jest.SpyInstance,
  name: string,
  email: string,
): Promise<{
  id: string;
  name: string;
  role: string;
  password?: unknown;
  password_hash?: unknown;
}> {
  const password = 'test-password-123';
  const response = await client
    .post('/api/auth/sign-up/email')
    .send({ name, email, password, role: 'admin' })
    .expect(200);
  expect(response.body.user.role).toBe('user');

  const verificationLog = emailLogSpy.mock.calls
    .map(([message]) => message)
    .find(
      (message): message is string =>
        typeof message === 'string' &&
        message.startsWith(`[Better Auth email verification] ${email}: `),
    );
  if (!verificationLog) {
    throw new Error(`No verification link was logged for ${email}`);
  }
  const urlStart = verificationLog.indexOf('http');
  if (urlStart < 0) {
    throw new Error(`Invalid verification link was logged for ${email}`);
  }
  const token = new URL(verificationLog.slice(urlStart)).searchParams.get(
    'token',
  );
  if (!token) {
    throw new Error(`Verification link for ${email} has no token`);
  }

  await client
    .get('/api/auth/verify-email')
    .query({ token })
    .expect(200);
  await client
    .post('/api/auth/sign-in/email')
    .send({ email, password })
    .expect(200);

  return response.body.user as {
    id: string;
    name: string;
    role: string;
    password?: unknown;
    password_hash?: unknown;
  };
}
