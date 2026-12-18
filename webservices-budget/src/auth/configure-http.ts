import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { toNodeHandler } from 'better-auth/node';
import { json, urlencoded } from 'express';
import type { AuthConfig, ServerConfig } from '../config/configuration';
import { AuthService } from './auth.service';

export function configureHttpApplication(app: INestApplication): void {
  const config = app
    .get(ConfigService<ServerConfig>)
    .getOrThrow<AuthConfig>('auth');

  app.enableCors({
    origin: config.trustedOrigins,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  app
    .getHttpAdapter()
    .getInstance()
    .all('/api/auth/*splat', toNodeHandler(app.get(AuthService).auth));

  app.use(json());
  app.use(urlencoded({ extended: true }));
  app.setGlobalPrefix('api');
}
