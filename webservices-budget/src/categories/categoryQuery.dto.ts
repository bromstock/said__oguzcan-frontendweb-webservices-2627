import { PaginationQueryDto } from '../common/pagination-query.dto';

export class CategoryQueryDto extends PaginationQueryDto {
  search?: string;
}

