import { createClient } from "@supabase/supabase-js";

// URL und Publishable Key sind öffentlich (sie stehen ohnehin im Browser);
// den Schutz übernehmen RLS und die st_*-Funktionen in der Datenbank.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://zymluornmeknfmjibqhr.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_8y6iFgl6UMvaFpGvI_yEpg_r9GLQQGI",
  { auth: { flowType: "pkce" } }
);
