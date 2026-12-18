import { PaginationMetaDto } from '../common/pagination-meta.dto';
import { CategoryResponseDto } from '../categories/category-response.dto';
import { ComponentResponseDto } from './component-response.dto';

export class ComponentListItemDto extends ComponentResponseDto {
  category: CategoryResponseDto | null;
}

export class ComponentListResponseDto extends PaginationMetaDto {
  items: ComponentListItemDto[];
}
