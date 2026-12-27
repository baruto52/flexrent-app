import { createClient } from "@supabase/supabase-js";

// URL und Publishable Key sind öffentlich (sie stehen ohnehin im Browser);
// den Schutz übernehmen RLS und die st_*-Funktionen in der Datenbank.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "http://localhost:54321",
  process.env.NEXT_PUBLIC_SUPABASE_KEY || "nicht-eingerichtet",
  { auth: { flowType: "pkce" } }
);
