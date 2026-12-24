import { getSupabase } from "@/lib/supabase/client";

/** The browser client, for the data helpers: unreachable when unconfigured, so it throws. */
export function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}
