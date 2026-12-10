/** Erreurs PostgREST / GoTrue liées à une clé JWT incompatible (hybride Cloud ↔ école). */

export const JWT_MISMATCH_MESSAGE =
  "JWT Cloud (ES256) refusé par l’école (HS256). Sur le serveur école, dans ~/supabase/docker, lance: bash fix_school_jwt_for_cloud.sh (voir supabase/fix_school_jwt_for_cloud.sh). Remets un JWT_SECRET texte HS256 si tu y as collé un JWKS. Dans l’app .env, utilise la clé anon Cloud eyJ… (pas sb_publishable_…).";

export function isJwtKeyError(error: unknown): boolean {
  const err = error as { message?: string; code?: string; details?: string } | null;
  const message = `${err?.message ?? ""} ${err?.details ?? ""}`;
  const code = String(err?.code ?? "");
  return (
    code === "PGRST301" ||
    /suitable key|wrong key type|decode the JWT|None of the keys/i.test(message)
  );
}

export function mapDataApiError(error: unknown, fallback: string): string {
  if (isJwtKeyError(error)) return JWT_MISMATCH_MESSAGE;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
