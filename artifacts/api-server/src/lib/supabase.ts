import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { logger } from "./logger";

const supabaseUrl =
  process.env.SUPABASE_URL ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  "https://vfeyolmxifnventgevpi.supabase.co";

// The service-role key MUST stay strictly on the backend and NEVER be exposed to clients.
const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  "";

let clientInstance: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (!clientInstance) {
    if (!supabaseUrl) {
      throw new Error("SUPABASE_URL is not configured.");
    }
    clientInstance = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return clientInstance;
}

export interface VerifiedUser {
  id: string;
  email: string;
}

/**
 * Validates a Bearer JWT using Supabase Auth.
 * Derives verified user ID and verified email strictly from the server/token.
 */
export async function verifyAuthToken(token: string): Promise<VerifiedUser | null> {
  if (!token) return null;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      logger.warn("Failed to verify Supabase JWT");
      return null;
    }

    return {
      id: data.user.id,
      email: data.user.email ?? "",
    };
  } catch (err: any) {
    logger.error("Exception during token verification");
    return null;
  }
}

