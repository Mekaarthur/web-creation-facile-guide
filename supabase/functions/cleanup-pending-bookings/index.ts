import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

// Fail closed: the legacy job deleted pending bookings without establishing
// payment finality. No database access or personal data is returned here.
// Re-enable cleanup only after a separate, reviewed retention workflow.
serve(() => new Response(
  JSON.stringify({ success: false, code: "CLEANUP_SUSPENDED", cleaned: 0 }),
  { status: 410, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } },
));
