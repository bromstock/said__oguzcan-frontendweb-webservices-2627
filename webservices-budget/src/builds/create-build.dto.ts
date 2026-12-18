import { CreateBuildComponentDto } from '../build-components/create-build-component.dto';

export class CreateBuildDto {
  name: string;
  description?: string;
  user_id: number;
  category_ids: number[];
  components: Omit<CreateBuildComponentDto, 'build_id'>[];
}
