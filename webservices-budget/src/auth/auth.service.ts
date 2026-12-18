import { apiKey } from '@better-auth/api-key';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { passkey } from '@better-auth/passkey';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { count, eq } from 'drizzle-orm';
import { betterAuth, type Auth, type BetterAuthOptions } from 'better-auth';
import { APIError } from 'better-auth/api';
import { openAPI } from 'better-auth/plugins/open-api';
import { twoFactor } from 'better-auth/plugins/two-factor';
import type { AuthConfig, ServerConfig } from '../config/configuration';
import { DrizzleService } from '../drizzle/drizzle.service';
import {
  account,
  apikey,
  passkey as passkeyTable,
  session,
  twoFactor as twoFactorTable,
  users,
  verification,
} from '../drizzle/schema';

const providerCredentials = (
  provider: string,
  clientIdName: string,
  clientSecretName: string,
): { clientId: string; clientSecret: string } | undefined => {
  const clientId = process.env[clientIdName]?.trim();
  const clientSecret = process.env[clientSecretName]?.trim();

  if (Boolean(clientId) !== Boolean(clientSecret)) {
    throw new Error(
      `${provider} OAuth requires both ${clientIdName} and ${clientSecretName}`,
    );
  }
  if (!clientId || !clientSecret) {
    return undefined;
  }

  return { clientId, clientSecret };
};

const createAuth = (
  database: DrizzleService['db'],
  config: AuthConfig,
  env: string,
): Auth => {
  if (env === 'production') {
    throw new Error(
      'The development email logger is not suitable for production; configure a real email provider first',
    );
  }

  const google = providerCredentials(
    'Google',
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
  );
  const apple = providerCredentials(
    'Apple',
    'APPLE_CLIENT_ID',
    'APPLE_CLIENT_SECRET',
  );
  const microsoft = providerCredentials(
    'Microsoft',
    'MICROSOFT_CLIENT_ID',
    'MICROSOFT_CLIENT_SECRET',
  );
  const socialProviders: NonNullable<BetterAuthOptions['socialProviders']> = {};
  if (google) {
    socialProviders.google = google;
  }
  if (apple) {
    socialProviders.apple = apple;
  }
  if (microsoft) {
    socialProviders.microsoft = { ...microsoft, tenantId: 'common' };
  }
  if (!google) {
    console.warn(
      'Google OAuth is disabled until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are configured',
    );
  }
  if (!apple) {
    console.warn(
      'Apple OAuth is disabled until APPLE_CLIENT_ID and APPLE_CLIENT_SECRET are configured',
    );
  }
  if (!microsoft) {
    console.warn(
      'Microsoft OAuth is disabled until MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET are configured',
    );
  }

  const trustedOrigins = [
    ...config.trustedOrigins,
    ...(apple ? ['https://appleid.apple.com'] : []),
  ];
  const logEmail = (kind: string, email: string, url: string) => {
    console.info(`[Better Auth ${kind}] ${email}: ${url}`);
  };

  const options: BetterAuthOptions = {
    appName: 'Budget Builds',
    baseURL: config.baseUrl,
    secret: config.secret,
    trustedOrigins,
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => {
          const [target] = await database
            .select({ role: users.role })
            .from(users)
            .where(eq(users.id, user.id));
          if (target?.role !== 'admin') {
            return;
          }

          const [adminCount] = await database
            .select({ total: count() })
            .from(users)
            .where(eq(users.role, 'admin'));
          if (adminCount.total <= 1) {
            throw new APIError('CONFLICT', {
              message: 'The last administrator cannot be deleted',
            });
          }
        },
        afterDelete: async (user) => {
          await database.delete(apikey).where(eq(apikey.referenceId, user.id));
        },
      },
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'user',
          input: false,
        },
      },
    },
    database: drizzleAdapter(database, {
      provider: 'mysql',
      schema: {
        user: users,
        session,
        account,
        verification,
        twoFactor: twoFactorTable,
        passkey: passkeyTable,
        apikey,
      },
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      sendResetPassword: async ({ user, url }) => {
        logEmail('password reset', user.email, url);
      },
    },
    emailVerification: {
      sendVerificationEmail: async ({ user, url }) => {
        logEmail('email verification', user.email, url);
      },
      sendOnSignUp: true,
      sendOnSignIn: true,
    },
    socialProviders,
    rateLimit: {
      enabled: true,
      window: 10,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 10, max: 3 },
        '/sign-up/email': { window: 60, max: 3 },
      },
    },
    advanced: {
      useSecureCookies: env === 'production',
    },
    plugins: [
      twoFactor(),
      passkey({
        rpID: new URL(config.trustedOrigins[0]).hostname,
        rpName: 'Budget Builds',
        origin: config.trustedOrigins,
      }),
      apiKey({
        defaultPrefix: 'budget_',
        keyExpiration: {
          defaultExpiresIn: 90 * 24 * 60 * 60,
          maxExpiresIn: 90,
        },
        rateLimit: {
          enabled: true,
          timeWindow: 60 * 60 * 1000,
          maxRequests: 1000,
        },
        customAPIKeyGetter: (context) => {
          const request = context.request;
          if (!request) {
            return null;
          }
          const authorization = request.headers.get('authorization');
          const bearer = authorization?.match(/^Bearer\s+(\S+)$/i);
          return bearer?.[1] ?? request.headers.get('x-api-key');
        },
      }),
      ...(env === 'production' ? [] : [openAPI()]),
    ],
  };
  return betterAuth(options);
};

type BudgetAuth = ReturnType<typeof createAuth>;

@Injectable()
export class AuthService {
  readonly auth: BudgetAuth;

  constructor(
    database: DrizzleService,
    configService: ConfigService<ServerConfig>,
  ) {
    const config = configService.getOrThrow<AuthConfig>('auth');
    this.auth = createAuth(
      database.db,
      config,
      configService.getOrThrow<string>('env'),
    );
  }
}
