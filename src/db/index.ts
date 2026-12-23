import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const host = process.env['SQL_HOST']?.trim();
    const isUnixSocket = Boolean(host && host.startsWith('/'));
    const rawPort = process.env['SQL_PORT']?.trim();
    const parsedPort = rawPort ? Number.parseInt(rawPort, 10) : undefined;
    const sslMode = process.env['SQL_SSL']?.trim().toLowerCase();

    global._postgresPool = new Pool({
      host,
      port:
        !isUnixSocket && parsedPort && Number.isFinite(parsedPort)
          ? parsedPort
          : undefined,
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      ssl: isUnixSocket
        ? undefined
        : sslMode === 'false'
          ? false
          : { rejectUnauthorized: true },
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
