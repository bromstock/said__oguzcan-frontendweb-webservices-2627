import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configureSwagger(app: INestApplication): void {
  if (process.env.NODE_ENV === 'production') {
    return;
  }

  const config = new DocumentBuilder()
    .setTitle('PB builder API')
    .setDescription(
      'API voor het samenstellen van desktopcomputers. Beveiligde routes vereisen een Better Auth-sessie. Better Auth-routes worden apart gedocumenteerd op /api/auth/reference en staan niet in dit OpenAPI-document.',
    )
    .setVersion('1.0')
    .addSecurity('session-cookie', {
      type: 'apiKey',
      in: 'cookie',
      name: 'better-auth.session_token',
    })
    .build();
  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api/docs', app, document, {
    jsonDocumentUrl: 'api/docs-json',
  });
}
