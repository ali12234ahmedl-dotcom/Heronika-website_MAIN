import { createClient, type Client } from "@libsql/client/web";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "../../api-server/lib/db/src/schema";

export type Db = LibSQLDatabase<typeof schema>;
export { schema };

export interface DbEnv {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
}

export function createDb(env: DbEnv): { db: Db; client: Client } {
  const url = env.TURSO_DATABASE_URL;
  if (!url) {
    throw new Error("TURSO_DATABASE_URL must be set on Cloudflare Pages.");
  }
  const client = createClient({
    url,
    authToken: env.TURSO_AUTH_TOKEN,
  });
  const db = drizzle(client, { schema });
  return { db, client };
}
