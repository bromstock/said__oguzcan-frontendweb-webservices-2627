import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { eq, inArray, or } from 'drizzle-orm';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { DrizzleService } from '../src/drizzle/drizzle.service';
import {
  buildComponents,
  builds,
  categories,
  components,
  users,
} from '../src/drizzle/schema';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let runId: string | undefined;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/api')
      .expect(200)
      .expect('sup g!');
  });

  it('supports the build, component, category, and user API flow', async () => {
    const testRunId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    runId = testRunId;
    const userResponse = await request(app.getHttpServer())
      .post('/api/users')
      .send({
        username: `builder-${testRunId}`,
        email: `builder-${testRunId}@example.test`,
        password_hash: 'test-hash',
      })
      .expect(201);
    expect(userResponse.body.user_id).toEqual(expect.any(Number));
    expect(userResponse.body.username).toBe(`builder-${testRunId}`);
    expect(userResponse.body.password_hash).toBeUndefined();

    const categoryResponse = await request(app.getHttpServer())
      .post('/api/categories')
      .send({ name: `Processor ${testRunId}`, description: 'CPUs' })
      .expect(201);
    const categoryId = categoryResponse.body.category_id as number;
    await request(app.getHttpServer())
      .post('/api/categories')
      .send({ name: `pROCESSOR ${testRunId}` })
      .expect(409);
    const buildCategoryResponse = await request(app.getHttpServer())
      .post('/api/categories')
      .send({
        name: `Workstation ${testRunId}`,
        description: 'Build category',
      })
      .expect(201);
    const buildCategoryId = buildCategoryResponse.body.category_id as number;
    const gamingCategoryResponse = await request(app.getHttpServer())
      .post('/api/categories')
      .send({ name: `Gaming ${testRunId}` })
      .expect(201);
    const gamingCategoryId = gamingCategoryResponse.body.category_id as number;

    const componentResponse = await request(app.getHttpServer())
      .post('/api/components')
      .send({
        name: `Example CPU ${testRunId}`,
        manufacturer: `Brand-${testRunId}`,
        form_factor: `Socket-${testRunId}`,
        category_id: categoryId,
        price: 250,
      })
      .expect(201);
    const componentId = componentResponse.body.component_id as number;

    const secondComponentResponse = await request(app.getHttpServer())
      .post('/api/components')
      .send({ name: `Second CPU ${testRunId}`, category_id: categoryId })
      .expect(201);
    const secondComponentId = secondComponentResponse.body
      .component_id as number;

    const buildResponse = await request(app.getHttpServer())
      .post('/api/builds')
      .send({
        name: `Workstation ${testRunId}`,
        user_id: userResponse.body.user_id,
        category_ids: [buildCategoryId, gamingCategoryId],
        components: [{ component_id: componentId, quantity: 1 }],
      })
      .expect(201);
    const buildId = buildResponse.body.build_id as number;
    expect(buildResponse.body.user).not.toHaveProperty('password_hash');
    expect(buildResponse.body.components).toHaveLength(1);
    expect(
      buildResponse.body.categories.map(
        (category: { category_id: number }) => category.category_id,
      ),
    ).toEqual(expect.arrayContaining([buildCategoryId, gamingCategoryId]));

    const relatedBuildResponse = await request(app.getHttpServer())
      .post('/api/builds')
      .send({
        name: `Another workstation ${testRunId}`,
        user_id: userResponse.body.user_id,
        category_ids: [categoryId, gamingCategoryId],
        components: [{ component_id: secondComponentId, quantity: 2 }],
      })
      .expect(201);
    const relatedBuildId = relatedBuildResponse.body.build_id as number;
    await request(app.getHttpServer())
      .post('/api/builds')
      .send({
        name: `Uncategorized ${testRunId}`,
        user_id: userResponse.body.user_id,
        category_ids: [],
        components: [{ component_id: secondComponentId, quantity: 1 }],
      })
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/builds')
      .expect(200)
      .expect(({ body }) =>
        expect(
          body.items.map((build: { build_id: number }) => build.build_id),
        ).toEqual(expect.arrayContaining([buildId, relatedBuildId])),
      );
    await request(app.getHttpServer())
      .get('/api/builds')
      .query({ search: `Another workstation ${testRunId}` })
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toHaveLength(1);
        expect(body.items[0].build_id).toBe(relatedBuildId);
      });
    await request(app.getHttpServer())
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
    await request(app.getHttpServer())
      .get(`/api/builds/${buildId}`)
      .expect(200)
      .expect(({ body }) => expect(body.name).toBe(`Workstation ${testRunId}`));
    await request(app.getHttpServer())
      .get(`/api/builds/${buildId}/components`)
      .expect(200)
      .expect(({ body }) => expect(body[0].quantity).toBe(1));
    await request(app.getHttpServer())
      .get(`/api/builds/${buildId}/categories`)
      .expect(200)
      .expect(({ body }) =>
        expect(
          body.map((build: { build_id: number }) => build.build_id),
        ).toContain(relatedBuildId),
      );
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

    await request(app.getHttpServer())
      .post(`/api/builds/${buildId}/components/${secondComponentId}`)
      .send({ quantity: 3 })
      .expect(201);
    await request(app.getHttpServer())
      .put(`/api/builds/${buildId}/components/${secondComponentId}`)
      .send({ quantity: 4 })
      .expect(200)
      .expect(({ body }) => expect(body.quantity).toBe(4));
    await request(app.getHttpServer())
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
    await request(app.getHttpServer())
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
    await request(app.getHttpServer())
      .delete(`/api/builds/${buildId}/components/${secondComponentId}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/api/builds/${buildId}/components/${componentId}`)
      .expect(400);
    await request(app.getHttpServer())
      .delete(`/api/builds/${relatedBuildId}`)
      .expect(204);
  });

  afterEach(async () => {
    try {
      if (runId) {
        await cleanupTestData(app.get(DrizzleService).db, runId);
      }
    } finally {
      runId = undefined;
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
      .select({ user_id: users.user_id })
      .from(users)
      .where(
        or(
          eq(users.username, `builder-${runId}`),
          eq(users.email, `builder-${runId}@example.test`),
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
  const userIds = testUsers.map(({ user_id }) => user_id);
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
    await db.delete(users).where(inArray(users.user_id, userIds));
  }
}
