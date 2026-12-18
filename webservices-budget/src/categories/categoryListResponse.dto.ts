import { PaginationMetaDto } from '../common/pagination-meta.dto';
import { ComponentResponseDto } from '../components/component-response.dto';
import { CategoryResponseDto } from './category-response.dto';

export class CategoryListItemDto extends CategoryResponseDto {
  components: ComponentResponseDto[];
}

export class CategoryListResponseDto extends PaginationMetaDto {
  items: CategoryListItemDto[];
}
