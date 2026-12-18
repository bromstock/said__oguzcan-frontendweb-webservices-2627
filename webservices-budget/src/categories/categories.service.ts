import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { count, eq, like } from 'drizzle-orm';
import { CreateCategoryDto } from './create-category.dto';
import { DrizzleService } from '../drizzle/drizzle.service';
import { categories } from '../drizzle/schema';
import { CategoryQueryDto } from './categoryQuery.dto';
import { CategoryListResponseDto } from './categoryListResponse.dto';
import { normalizeSearch, parsePagination } from '../common/pagination';

function isDuplicateEntryError(error: unknown): boolean {
  const seen = new Set<object>();
  let current = error;
  while (
    typeof current === 'object' &&
    current !== null &&
    !seen.has(current)
  ) {
    seen.add(current);
    if ('code' in current && current.code === 'ER_DUP_ENTRY') {
      return true;
    }
    current = 'cause' in current ? current.cause : undefined;
  }
  return false;
}

@Injectable()
export class CategoriesService {
  constructor(private readonly database: DrizzleService) {}

  async create(dto: CreateCategoryDto) {
    if (!dto || typeof dto.name !== 'string' || dto.name.trim().length === 0) {
      throw new BadRequestException('Category name is required');
    }
    if (dto.description !== undefined && typeof dto.description !== 'string') {
      throw new BadRequestException('Category description must be a string');
    }

    const name = dto.name.trim();
    const [existing] = await this.database.db
      .select({ category_id: categories.category_id })
      .from(categories)
      .where(eq(categories.name, name));
    if (existing) {
      throw new ConflictException('A category with this name already exists');
    }

    let inserted: { category_id: number };
    try {
      [inserted] = await this.database.db
        .insert(categories)
        .values({ name, description: dto.description })
        .$returningId();
    } catch (error) {
      if (isDuplicateEntryError(error)) {
        throw new ConflictException(
          'A category with this name already exists',
        );
      }
      throw error;
    }

    const [category] = await this.database.db
      .select()
      .from(categories)
      .where(eq(categories.category_id, inserted.category_id));
    return category;
  }

  async findComponents(categoryId: number) {
    const result = await this.database.db.query.categories.findFirst({
      where: { category_id: { eq: categoryId } },
      with: { components: true },
    });
    if (!result) {
      throw new NotFoundException('Category not found');
    }

    const { components: categoryComponents, ...category } = result;
    return categoryComponents.map((component) => ({ ...component, category }));
  }

  async getAll(query: CategoryQueryDto): Promise<CategoryListResponseDto> {
    const search = normalizeSearch(query.search);
    const pagination = parsePagination(query);
    const searchPattern = search ? `%${search}%` : undefined;
    const [items, countRows] = await Promise.all([
      this.database.db.query.categories.findMany({
        columns: { category_id: true, name: true, description: true },
        with: { components: true },
        orderBy: { name: 'desc' },
        limit: pagination.pageSize,
        offset: pagination.offset,
        ...(searchPattern
          ? { where: { name: { like: searchPattern } } }
          : {}),
      }),
      this.database.db
        .select({ total: count() })
        .from(categories)
        .where(
          searchPattern ? like(categories.name, searchPattern) : undefined,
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
}
