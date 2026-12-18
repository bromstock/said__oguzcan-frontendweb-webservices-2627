const required = (name: string): string => {
  const value = process.env[name];

  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
};

const databasePort = (): number => {
  const value = process.env.DB_PORT;
  const port = value === undefined ? 3306 : Number(value);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port');
  }

  return port;
};

export default (): ServerConfig => {
  return {
    env: process.env.NODE_ENV ?? '',
    auth: {
      secret: authSecret(),
      baseUrl: authBaseUrl(),
      trustedOrigins: trustedOrigins(),
    },
    database: {
      host: required('DB_HOST'),
      port: databasePort(),
      user: required('DB_USER'),
      password: required('DB_PASSWORD'),
      database: required('DB_NAME'),
    },
  };
};

const authSecret = (): string => {
  const secret = required('BETTER_AUTH_SECRET');
  if (secret.length < 32) {
    throw new Error('BETTER_AUTH_SECRET must be at least 32 characters');
  }
  return secret;
};

const authBaseUrl = (): string => {
  const baseUrl = process.env.BETTER_AUTH_URL;
  if (baseUrl === undefined && process.env.NODE_ENV === 'production') {
    throw new Error('Missing required environment variable: BETTER_AUTH_URL');
  }
  return baseUrl ?? 'http://localhost:3000';
};

const trustedOrigins = (): string[] => {
  const configuredOrigins = process.env.BETTER_AUTH_TRUSTED_ORIGINS;
  if (configuredOrigins === undefined) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'Missing required environment variable: BETTER_AUTH_TRUSTED_ORIGINS',
      );
    }
    return ['http://localhost:5173'];
  }

  const origins = configuredOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  if (origins.length === 0) {
    throw new Error('BETTER_AUTH_TRUSTED_ORIGINS must contain an origin');
  }
  for (const origin of origins) {
    const parsedOrigin = new URL(origin);
    if (
      parsedOrigin.origin !== origin ||
      !['http:', 'https:'].includes(parsedOrigin.protocol)
    ) {
      throw new Error(
        `BETTER_AUTH_TRUSTED_ORIGINS must contain origins without paths: ${origin}`,
      );
    }
  }
  return origins;
};

export interface ServerConfig {
  env: string;
  auth: AuthConfig;
  database: DatabaseConfig;
}

export interface AuthConfig {
  secret: string;
  baseUrl: string;
  trustedOrigins: string[];
}

export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}
