import { PaginationQueryDto } from '../common/pagination-query.dto';

export class BuildQueryDto extends PaginationQueryDto {
  search?: string;
}
