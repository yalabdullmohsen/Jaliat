// rec-archive (v732a، قرار يوسف 26/12/2026): الباب الوحيد لبرنامج أرشفة الصوت على جهاز الوزارة. المنطق في _shared/rec_archive.ts
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { handle } from "../_shared/rec_archive.ts";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
Deno.serve((req) => handle(req, sb));
