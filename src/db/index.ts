import { DATABASE_URL } from 'astro:env/server';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

export function getDb() {
  if (!DATABASE_URL) return null;
  return drizzle(neon(DATABASE_URL), { schema });
}
