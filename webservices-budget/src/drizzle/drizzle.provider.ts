import { Inject, Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle, MySql2Database } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import type { DatabaseConfig, ServerConfig } from '../config/configuration';

export const DrizzleAsyncProvider = 'DrizzleAsyncProvider';

export const InjectDrizzle = () => Inject(DrizzleAsyncProvider);

export const drizzleProvider: Provider = {
  provide: DrizzleAsyncProvider,
  inject: [ConfigService],
  useFactory: async (
    configService: ConfigService<ServerConfig>,
  ): Promise<DatabaseProvider> => {
    const databaseConfig = configService.getOrThrow<DatabaseConfig>('database');

    return drizzle({
      client: mysql.createPool({
        ...databaseConfig,
        connectionLimit: 5,
      }),
    });
  },
};

export type DatabaseProvider = MySql2Database & {
  $client: mysql.Pool;
};
