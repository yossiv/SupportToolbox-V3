import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "@shared/schema";

let db: ReturnType<typeof drizzle> | null = null;

// Try DATABASE_URL first, then construct from individual PG* variables
let databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl && process.env.PGHOST && process.env.PGDATABASE) {
  // Construct DATABASE_URL from individual variables
  const user = process.env.PGUSER || 'postgres';
  const password = process.env.PGPASSWORD || '';
  const host = process.env.PGHOST;
  const port = process.env.PGPORT || '5432';
  const database = process.env.PGDATABASE;
  
  databaseUrl = `postgresql://${user}:${password}@${host}:${port}/${database}?sslmode=require`;
  console.log('Constructed DATABASE_URL from PG* variables');
}

if (databaseUrl) {
  try {
    const sql = neon(databaseUrl);
    db = drizzle(sql, { schema });
    console.log('✅ Database connected successfully');
  } catch (error) {
    console.error('❌ Database connection failed:', error);
  }
} else {
  console.warn('⚠️  DATABASE_URL not set - using in-memory storage');
}

export { db };