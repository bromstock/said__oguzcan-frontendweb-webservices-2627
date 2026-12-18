import type { InferSelectModel } from 'drizzle-orm';
import type { builds, categories, components, users } from '../drizzle/schema';
import { PaginationMetaDto } from '../common/pagination-meta.dto';

export type BuildListItemDto = InferSelectModel<typeof builds> & {
  user: Pick<InferSelectModel<typeof users>, 'user_id' | 'username' | 'email'>;
  categories: InferSelectModel<typeof categories>[];
  components: (InferSelectModel<typeof components> & { quantity: number })[];
};

export class BuildListResponseDto extends PaginationMetaDto {
  items: BuildListItemDto[];
}
