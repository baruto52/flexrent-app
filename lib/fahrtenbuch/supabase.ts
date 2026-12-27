import { createClient } from "@supabase/supabase-js";

// Das Fahrtenbuch hat ein eigenes Supabase-Projekt, getrennt vom Marktplatz.
// URL und Publishable Key sind öffentlich (sie stehen ohnehin im Browser);
// den Schutz übernehmen RLS und die fb_*-Funktionen in der Datenbank.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_FAHRTENBUCH_SUPABASE_URL || "https://gcmpmqaweknfgstshshy.supabase.co",
  process.env.NEXT_PUBLIC_FAHRTENBUCH_SUPABASE_KEY || "sb_publishable_1RxaLCe6-FYl52jxA9MtiA_a6qTjitw",
  // PKCE, damit der Marktplatz-Client Bestätigungslinks nicht für seine hält.
  { auth: { flowType: "pkce" } }
);
