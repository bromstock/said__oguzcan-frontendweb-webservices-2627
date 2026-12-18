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
    database: {
      host: required('DB_HOST'),
      port: databasePort(),
      user: required('DB_USER'),
      password: required('DB_PASSWORD'),
      database: required('DB_NAME'),
    },
  };
};

export interface ServerConfig {
  env: string;
  database: DatabaseConfig;
}

export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}
