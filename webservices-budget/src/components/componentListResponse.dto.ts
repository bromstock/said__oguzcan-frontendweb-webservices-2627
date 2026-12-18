import type { InferSelectModel } from 'drizzle-orm';
import type { categories, components } from '../drizzle/schema';
import { PaginationMetaDto } from '../common/pagination-meta.dto';

export type ComponentListItemDto = InferSelectModel<typeof components> & {
  category: InferSelectModel<typeof categories> | null;
};

export class ComponentListResponseDto extends PaginationMetaDto {
  items: ComponentListItemDto[];
}
