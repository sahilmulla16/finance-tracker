import { pool } from "@workspace/db";

export function validateStorageConfiguration(env: NodeJS.ProcessEnv = process.env): void {
  if (!env.DATABASE_URL) {
    if (env.NODE_ENV !== "production" && env.ENTITLEMENT_STORAGE === "memory") return;
    throw new Error("DATABASE_URL is required for persistent entitlement storage.");
  }
  try {
    const url = new URL(env.DATABASE_URL);
    if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname) throw new Error();
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }
}

export async function verifyDatabaseReadiness(): Promise<void> {
  validateStorageConfiguration();
  if (!process.env.DATABASE_URL) return;
  await pool.query({
    text: "SELECT 1 FROM public.user_entitlements LIMIT 0",
  });
}
