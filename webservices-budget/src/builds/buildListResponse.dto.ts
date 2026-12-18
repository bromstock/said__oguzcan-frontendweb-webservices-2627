import { PaginationMetaDto } from '../common/pagination-meta.dto';
import { CategoryResponseDto } from '../categories/category-response.dto';
import { ComponentResponseDto } from '../components/component-response.dto';

export class BuildUserResponseDto {
  id: string;
  name: string;
  email: string;
}

export class BuildComponentResponseDto extends ComponentResponseDto {
  quantity: number;
}

export class BuildListItemDto {
  build_id: number;
  name: string;
  description: string | null;
  user_id: string;
  user: BuildUserResponseDto;
  categories: CategoryResponseDto[];
  components: BuildComponentResponseDto[];
}

export class BuildListResponseDto extends PaginationMetaDto {
  items: BuildListItemDto[];
}
