import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthController } from './health/health.controller';
import { BuildsModule } from './builds/builds.module';
import { UsersModule } from './users/users.module';
import { ComponentsModule } from './components/components.module';
import { CategoriesModule } from './categories/categories.module';
import configuration from './config/configuration';
import { DrizzleModule } from './drizzle/drizzle.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    DrizzleModule,
    BuildsModule,
    UsersModule,
    ComponentsModule,
    CategoriesModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
