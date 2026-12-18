import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, count, eq, inArray, like, ne } from 'drizzle-orm';
import { UpdateBuildComponentDto } from '../build-components/update-build-component.dto';
import { DrizzleService } from '../drizzle/drizzle.service';
import { normalizeSearch, parsePagination } from '../common/pagination';
import type { Pagination } from '../common/pagination';
import {
  buildCategories,
  buildComponents,
  builds,
  categories,
  components,
} from '../drizzle/schema';
import { CreateBuildDto } from './create-build.dto';
import { UpdateBuildDto } from './update-build.dto';
import { BuildListResponseDto } from './buildListResponse.dto';
import { BuildQueryDto } from './buildQuery.dto';

const allowedBuildUpdateFields: ReadonlySet<string> = new Set([
  'name',
  'description',
  'category_ids',
]);

@Injectable()
export class BuildsService {
  constructor(private readonly database: DrizzleService) {}

  async findAll(
    query: BuildQueryDto,
    userId: string,
    isAdmin = false,
  ): Promise<BuildListResponseDto> {
    const search = normalizeSearch(query.search);
    const pagination = parsePagination(query);
    const searchPattern = search ? `%${search}%` : undefined;
    const [items, countRows] = await Promise.all([
      this.loadBuilds(userId, undefined, search, pagination, isAdmin),
      this.database.db
        .select({ total: count() })
        .from(builds)
        .where(
          and(
            isAdmin ? undefined : eq(builds.user_id, userId),
            searchPattern ? like(builds.name, searchPattern) : undefined,
          ),
        ),
    ]);
    const total = countRows[0].total;
    return {
      items,
      page: pagination.page,
      pageSize: pagination.pageSize,
      total,
      totalPages: Math.ceil(total / pagination.pageSize),
    };
  }

  async findOne(buildId: number, userId: string, isAdmin = false) {
    const [build] = await this.loadBuilds(
      userId,
      [buildId],
      '',
      undefined,
      isAdmin,
    );
    if (!build) {
      throw new NotFoundException('Build not found');
    }
    return build;
  }

  async create(dto: CreateBuildDto, userId: string) {
    if (!dto || typeof dto.name !== 'string' || dto.name.trim().length === 0) {
      throw new BadRequestException('Build name is required');
    }
    if (dto.description !== undefined && typeof dto.description !== 'string') {
      throw new BadRequestException('Build description must be a string');
    }
    if (!Array.isArray(dto.components) || dto.components.length === 0) {
      throw new BadRequestException('A build must have at least one component');
    }
    this.validateCategoryIds(dto.category_ids);
    await this.requireCategories(dto.category_ids);

    // valideer de componenten en hun hoeveelheden
    const componentIds = new Set<number>();
    for (const component of dto.components) {
      if (!component || typeof component !== 'object') {
        throw new BadRequestException('Each component entry must be an object');
      }
      if (
        !Number.isInteger(component.component_id) ||
        component.component_id < 1
      ) {
        throw new BadRequestException(
          'Each component entry must have a valid component_id',
        );
      }
      this.validateQuantity(component.quantity);
      if (componentIds.has(component.component_id)) {
        throw new BadRequestException(
          'A component can only be included once in a build',
        );
      }
      componentIds.add(component.component_id);
    }
    await this.requireComponents([...componentIds]);
    // valideer dat de componenten uniek zijn binnen de build
    const buildId = await this.database.db.transaction(async (transaction) => {
      const [inserted] = await transaction
        .insert(builds)
        .values({
          name: dto.name,
          description: dto.description,
          user_id: userId,
        })
        .$returningId();
      await transaction.insert(buildCategories).values(
        dto.category_ids.map((category_id) => ({
          build_id: inserted.build_id,
          category_id,
        })),
      );
      await transaction.insert(buildComponents).values(
        dto.components.map((component) => ({
          build_id: inserted.build_id,
          component_id: component.component_id,
          quantity: component.quantity,
        })),
      );
      return inserted.build_id;
    });

    return this.findOne(buildId, userId);
  }

  async update(
    buildId: number,
    dto: UpdateBuildDto,
    userId: string,
    isAdmin = false,
  ) {
    await this.findOne(buildId, userId, isAdmin);
    if (!dto || typeof dto !== 'object') {
      throw new BadRequestException('A request body is required');
    }
    if (Array.isArray(dto)) {
      throw new BadRequestException('The request body must be an object');
    }
    if (
      Object.keys(dto).some((field) => !allowedBuildUpdateFields.has(field))
    ) {
      throw new BadRequestException('The request contains unsupported fields');
    }
    if (
      dto.name !== undefined &&
      (typeof dto.name !== 'string' || dto.name.trim().length === 0)
    ) {
      throw new BadRequestException('Build name cannot be empty');
    }
    if (dto.description !== undefined && typeof dto.description !== 'string') {
      throw new BadRequestException('Build description must be a string');
    }
    const categoryIds = dto.category_ids;
    const buildFields: Pick<UpdateBuildDto, 'name' | 'description'> = {};
    if (dto.name !== undefined) {
      buildFields.name = dto.name;
    }
    if (dto.description !== undefined) {
      buildFields.description = dto.description;
    }
    if (categoryIds !== undefined) {
      this.validateCategoryIds(categoryIds);
      await this.requireCategories(categoryIds);
    }

    if (Object.keys(buildFields).length > 0 || categoryIds !== undefined) {
      await this.database.db.transaction(async (transaction) => {
        if (Object.keys(buildFields).length > 0) {
          await transaction
            .update(builds)
            .set(buildFields)
            .where(
              and(
                eq(builds.build_id, buildId),
                isAdmin ? undefined : eq(builds.user_id, userId),
              ),
            );
        }
        if (categoryIds !== undefined) {
          await transaction
            .delete(buildCategories)
            .where(eq(buildCategories.build_id, buildId));
          await transaction.insert(buildCategories).values(
            categoryIds.map((category_id) => ({
              build_id: buildId,
              category_id,
            })),
          );
        }
      });
    }
    return this.findOne(buildId, userId, isAdmin);
  }

  async remove(buildId: number, userId: string, isAdmin = false) {
    await this.findOne(buildId, userId, isAdmin);
    await this.database.db
      .delete(builds)
      .where(
        and(
          eq(builds.build_id, buildId),
          isAdmin ? undefined : eq(builds.user_id, userId),
        ),
      );
  }

  async findComponents(
    buildId: number,
    userId: string,
    isAdmin = false,
  ) {
    await this.findOne(buildId, userId, isAdmin);
    const rows = await this.database.db.query.buildComponents.findMany({
      where: { build_id: { eq: buildId } },
      with: { component: true },
    });
    return rows.map(({ component, quantity }) => ({
      ...component,
      quantity,
    }));
  }

  async addComponent(
    buildId: number,
    componentId: number,
    quantity: unknown,
    userId: string,
    isAdmin = false,
  ) {
    await this.findOne(buildId, userId, isAdmin);
    await this.requireComponent(componentId);
    this.validateQuantity(quantity);

    const [existing] = await this.database.db
      .select({ component_id: buildComponents.component_id })
      .from(buildComponents)
      .where(
        and(
          eq(buildComponents.build_id, buildId),
          eq(buildComponents.component_id, componentId),
        ),
      );
    if (existing) {
      throw new BadRequestException('The component is already in this build');
    }

    await this.database.db.insert(buildComponents).values({
      build_id: buildId,
      component_id: componentId,
      quantity,
    });
    return this.findComponents(buildId, userId, isAdmin);
  }

  async updateComponent(
    buildId: number,
    componentId: number,
    dto: UpdateBuildComponentDto | undefined,
    userId: string,
    isAdmin = false,
  ) {
    await this.findOne(buildId, userId, isAdmin);
    await this.requireComponent(componentId);
    if (!dto || typeof dto !== 'object') {
      throw new BadRequestException('A request body is required');
    }
    this.validateQuantity(dto.quantity);

    const [entry] = await this.database.db
      .select({ component_id: buildComponents.component_id })
      .from(buildComponents)
      .where(
        and(
          eq(buildComponents.build_id, buildId),
          eq(buildComponents.component_id, componentId),
        ),
      );
    if (!entry) {
      throw new NotFoundException('Component not found in this build');
    }

    await this.database.db
      .update(buildComponents)
      .set({ quantity: dto.quantity })
      .where(
        and(
          eq(buildComponents.build_id, buildId),
          eq(buildComponents.component_id, componentId),
        ),
      );
    const [updated] = await this.database.db.query.buildComponents.findMany({
      where: {
        build_id: { eq: buildId },
        component_id: { eq: componentId },
      },
      with: { component: true },
    });
    if (!updated) {
      throw new NotFoundException('Component not found in this build');
    }
    return { ...updated.component, quantity: updated.quantity };
  }

  async removeComponent(
    buildId: number,
    componentId: number,
    userId: string,
    isAdmin = false,
  ) {
    await this.findOne(buildId, userId, isAdmin);
    const entries = await this.database.db
      .select({ component_id: buildComponents.component_id })
      .from(buildComponents)
      .where(eq(buildComponents.build_id, buildId));
    if (!entries.some((entry) => entry.component_id === componentId)) {
      throw new NotFoundException('Component not found in this build');
    }
    if (entries.length === 1) {
      throw new BadRequestException('A build must have at least one component');
    }

    await this.database.db
      .delete(buildComponents)
      .where(
        and(
          eq(buildComponents.build_id, buildId),
          eq(buildComponents.component_id, componentId),
        ),
      );
  }

  async findRelatedBuilds(
    buildId: number,
    userId: string,
    isAdmin = false,
  ) {
    const build = await this.findOne(buildId, userId, isAdmin);
    const categoryIds = build.categories.map(({ category_id }) => category_id);
    if (categoryIds.length === 0) {
      return [];
    }

    const related = await this.database.db
      .selectDistinct({ build_id: buildCategories.build_id })
      .from(buildCategories)
      .where(
        and(
          ne(buildCategories.build_id, buildId),
          inArray(buildCategories.category_id, categoryIds),
        ),
      );

    return this.loadBuilds(
      userId,
      related.map(({ build_id }) => build_id),
      '',
      undefined,
      isAdmin,
    );
  }

  private async requireComponent(componentId: number) {
    const [component] = await this.database.db
      .select({ component_id: components.component_id })
      .from(components)
      .where(eq(components.component_id, componentId));
    if (!component) {
      throw new NotFoundException('Component not found');
    }
    return component;
  }

  private async requireComponents(componentIds: number[]) {
    const existingComponents = await this.database.db
      .select({ component_id: components.component_id })
      .from(components)
      .where(inArray(components.component_id, componentIds));
    if (existingComponents.length !== componentIds.length) {
      throw new BadRequestException(
        'One or more specified components do not exist',
      );
    }
  }

  private validateCategoryIds(
    categoryIds: unknown,
  ): asserts categoryIds is number[] {
    if (!Array.isArray(categoryIds) || categoryIds.length === 0) {
      throw new BadRequestException('A build must have at least one category');
    }
    const uniqueIds = new Set<number>();
    for (const categoryId of categoryIds) {
      if (!Number.isInteger(categoryId) || categoryId < 1) {
        throw new BadRequestException(
          'Each category_id must be a positive integer',
        );
      }
      if (uniqueIds.has(categoryId)) {
        throw new BadRequestException(
          'A category can only be included once in a build',
        );
      }
      uniqueIds.add(categoryId);
    }
  }

  private async requireCategories(categoryIds: number[]) {
    const existingCategories = await this.database.db
      .select({ category_id: categories.category_id })
      .from(categories)
      .where(inArray(categories.category_id, categoryIds));
    if (existingCategories.length !== categoryIds.length) {
      throw new BadRequestException(
        'One or more specified categories do not exist',
      );
    }
  }

  private validateQuantity(quantity: unknown): asserts quantity is number {
    if (
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      throw new BadRequestException('Quantity must be a positive integer');
    }
  }

  private async loadBuilds(
    userId: string,
    buildIds?: number[],
    search = '',
    pagination?: Pagination,
    isAdmin = false,
  ) {
    if (buildIds?.length === 0) {
      return [];
    }
    const normalizedSearch = search.trim();
    const where = {
      ...(!isAdmin ? { user_id: { eq: userId } } : {}),
      ...(buildIds ? { build_id: { in: buildIds } } : {}),
      ...(normalizedSearch ? { name: { like: `%${normalizedSearch}%` } } : {}),
    };
    const buildRows = await this.database.db.query.builds.findMany({
      ...(Object.keys(where).length > 0 ? { where } : {}),
      orderBy: { build_id: 'asc' },
      ...(pagination
        ? { limit: pagination.pageSize, offset: pagination.offset }
        : {}),
      with: {
        user: {
          columns: {
            id: true,
            name: true,
            email: true,
          },
        },
        categories: true,
        buildComponents: {
          with: { component: true },
        },
      },
    });

    return buildRows.map(({ buildComponents: entries, ...build }) => ({
      ...build,
      components: entries.map(({ component, quantity }) => ({
        ...component,
        quantity,
      })),
    }));
  }
}
