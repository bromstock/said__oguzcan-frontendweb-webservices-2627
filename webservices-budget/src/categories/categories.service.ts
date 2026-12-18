import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { CreateCategoryDto } from './create-category.dto';
import { DrizzleService } from '../drizzle/drizzle.service';
import { categories, components } from '../drizzle/schema';

@Injectable()
export class CategoriesService {
  constructor(private readonly database: DrizzleService) {}

  findAll() {
    return this.database.db.select().from(categories);
  }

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
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ER_DUP_ENTRY'
      ) {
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
    const [category] = await this.database.db
      .select()
      .from(categories)
      .where(eq(categories.category_id, categoryId));
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    const results = await this.database.db
      .select({ component: components })
      .from(components)
      .where(eq(components.category_id, categoryId));
    return results.map(({ component }) => ({ ...component, category }));
  }
}
