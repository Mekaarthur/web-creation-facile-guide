// Sign server-created cart and financial snapshots. Legacy clients cannot
// create valid snapshots by supplying arbitrary Stripe metadata.
export async function signPricedCheckout(services: string,userId: string,amountCents: number,email: string): Promise<string> {
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret) throw new Error("Configuration de paiement indisponible");
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC",key,
    encoder.encode(JSON.stringify([services,userId,amountCents,email]))));
  return Array.from(bytes,byte=>byte.toString(16).padStart(2,"0")).join("");
}
