import { CreateBuildComponentInputDto } from '../build-components/create-build-component-input.dto';

export class CreateBuildDto {
  name: string;
  description?: string;
  category_ids: number[];
  components: CreateBuildComponentInputDto[];
}
