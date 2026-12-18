import { PaginationQueryDto } from '../common/pagination-query.dto';

export class ComponentQueryDto extends PaginationQueryDto {
  search?: string;
}
