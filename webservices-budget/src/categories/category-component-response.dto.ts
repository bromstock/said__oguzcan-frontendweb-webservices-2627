import { ComponentResponseDto } from '../components/component-response.dto';
import { CategoryResponseDto } from './category-response.dto';

export class CategoryComponentResponseDto extends ComponentResponseDto {
  category: CategoryResponseDto;
}
