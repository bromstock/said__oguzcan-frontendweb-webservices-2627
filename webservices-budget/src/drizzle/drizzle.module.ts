import { Global, Module, OnModuleDestroy } from '@nestjs/common';
import {
  type DatabaseProvider,
  DrizzleAsyncProvider,
  drizzleProvider,
  InjectDrizzle,
} from './drizzle.provider';
import { DrizzleService } from './drizzle.service';

@Global()
@Module({
  providers: [drizzleProvider, DrizzleService],
  exports: [DrizzleAsyncProvider, DrizzleService],
})
export class DrizzleModule implements OnModuleDestroy {
  constructor(@InjectDrizzle() private readonly db: DatabaseProvider) {}

  async onModuleDestroy() {
    await this.db.$client.end();
  }
}
