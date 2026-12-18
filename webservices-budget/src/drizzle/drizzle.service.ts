import { Injectable } from '@nestjs/common';
import { InjectDrizzle, type DatabaseProvider } from './drizzle.provider';

@Injectable()
export class DrizzleService {
  constructor(@InjectDrizzle() readonly db: DatabaseProvider) {}
}
