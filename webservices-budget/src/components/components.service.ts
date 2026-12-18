import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { count, eq, like, or } from 'drizzle-orm';
import { CreateComponentDto } from './create-component.dto';
import { DrizzleService } from '../drizzle/drizzle.service';
import { categories, components } from '../drizzle/schema';
import { ComponentListResponseDto } from './componentListResponse.dto';
import { normalizeSearch, parsePagination } from '../common/pagination';
import { ComponentQueryDto } from './componentQuery.dto';

@Injectable()
export class ComponentsService {
  constructor(private readonly database: DrizzleService) {}

  async findAll(query: ComponentQueryDto): Promise<ComponentListResponseDto> {
    const search = normalizeSearch(query.search);
    const pagination = parsePagination(query);
    const searchPattern = search ? `%${search}%` : undefined;
    const [items, countRows] = await Promise.all([
      this.database.db.query.components.findMany({
      ...(searchPattern
        ? {
            where: {
              OR: [
                { name: { like: searchPattern } },
                { manufacturer: { like: searchPattern } },
                { form_factor: { like: searchPattern } },
              ],
            },
          }
        : {}),
      orderBy: { component_id: 'asc' },
      limit: pagination.pageSize,
      offset: pagination.offset,
      with: { category: true },
      }),
      this.database.db
      .select({ total: count() })
      .from(components)
      .where(
        searchPattern
          ? or(
              like(components.name, searchPattern),
              like(components.manufacturer, searchPattern),
              like(components.form_factor, searchPattern),
            )
          : undefined,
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

  async findOne(componentId: number) {
    const component = await this.database.db.query.components.findFirst({
      where: { component_id: { eq: componentId } },
      with: { category: true },
    });
    if (!component) {
      throw new NotFoundException('Component not found');
    }
    return component;
  }

  async create(dto: CreateComponentDto, userId: string) {
    if (!dto || typeof dto !== 'object') {
      throw new BadRequestException('A request body is required');
    }
    if (
      dto.name !== undefined &&
      (typeof dto.name !== 'string' || dto.name.trim().length === 0)
    ) {
      throw new BadRequestException('Component name cannot be empty');
    }
    const textFields = [
      'manufacturer',
      'form_factor',
      'description',
      'detail',
    ] as const;
    for (const field of textFields) {
      if (dto[field] !== undefined && typeof dto[field] !== 'string') {
        throw new BadRequestException(`${field} must be a string`);
      }
    }
    const numberFields = [
      'tdp_watts',
      'storage',
      'ram',
      'speed',
      'case_volume',
      'noise_level_db',
      'price',
    ] as const;
    for (const field of numberFields) {
      const value = dto[field];
      if (
        value !== undefined &&
        (typeof value !== 'number' || !Number.isFinite(value))
      ) {
        throw new BadRequestException(`${field} must be a number`);
      }
    }
    if (dto.category_id !== undefined && !Number.isInteger(dto.category_id)) {
      throw new BadRequestException('Category ID must be an integer');
    }
    if (dto.category_id !== undefined) {
      const [category] = await this.database.db
        .select({ category_id: categories.category_id })
        .from(categories)
        .where(eq(categories.category_id, dto.category_id));
      if (!category) {
        throw new BadRequestException('The specified category does not exist');
      }
    }

    const [inserted] = await this.database.db
      .insert(components)
      .values({
        name: dto.name,
        manufacturer: dto.manufacturer,
        form_factor: dto.form_factor,
        tdp_watts: dto.tdp_watts,
        storage: dto.storage,
        ram: dto.ram,
        speed: dto.speed,
        case_volume: dto.case_volume,
        noise_level_db: dto.noise_level_db,
        description: dto.description,
        detail: dto.detail,
        price: dto.price,
        category_id: dto.category_id,
        created_by: userId,
      })
      .$returningId();
    return this.findOne(inserted.component_id);
  }

  async findByCategory(categoryId: number) {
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
}
