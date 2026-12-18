import type { InferSelectModel } from 'drizzle-orm';
import type { categories, components } from '../drizzle/schema';
import { PaginationMetaDto } from '../common/pagination-meta.dto';

export type CategoryListItemDto = InferSelectModel<typeof categories> & {
  components: InferSelectModel<typeof components>[];
};

export class CategoryListResponseDto extends PaginationMetaDto {
  items: CategoryListItemDto[];
}
