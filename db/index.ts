import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL not set");

const globalForPool = globalThis as unknown as { __pgPool?: Pool };

const pool =
  globalForPool.__pgPool ??
  new Pool({
    connectionString: url,
    max: 5,
    ssl: url.includes("sslmode=") ? undefined : { rejectUnauthorized: false },
  });

if (process.env.NODE_ENV !== "production") globalForPool.__pgPool = pool;

export const db = drizzle(pool, { schema });
export { schema };
