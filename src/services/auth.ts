import { Ionicons } from "@expo/vector-icons";
import type { Session, User } from "@supabase/supabase-js";
import { makeRedirectUri } from "expo-auth-session";
import * as QueryParams from "expo-auth-session/build/QueryParams";
import * as WebBrowser from "expo-web-browser";

import { isJwtKeyError, JWT_MISMATCH_MESSAGE } from "../lib/jwtErrors";
import { bindCloudSessionToDataClient, supabase, supabaseAuth } from "../lib/supabase";

WebBrowser.maybeCompleteAuthSession();

export type UserProfile = {
  id: string;
  email: string | null;
  username: string | null;
  role: string | null;
  avatar_url: string | null;
  created_at: string | null;
};

export type AuthResult = {
  error?: string;
};

export type SsoProvider = "google" | "facebook";

export type SsoProviderOption = {
  id: SsoProvider;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

export const PRIMARY_SSO_PROVIDERS: SsoProviderOption[] = [
  { id: "google", label: "Google", icon: "logo-google" },
  { id: "facebook", label: "Facebook", icon: "logo-facebook" },
];

const redirectTo = makeRedirectUri({ path: "auth/callback" });

/** Connexion SSO via le Cloud (navigateur + deep link). */
export async function signInWithProvider(provider: SsoProvider): Promise<AuthResult> {
  const { data, error } = await supabaseAuth.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: provider === "google" ? { prompt: "select_account" } : undefined,
    },
  });
  if (error) return { error: authError(error.message) };
  if (!data.url) return { error: "Impossible d’ouvrir la connexion." };

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success" || !result.url) {
    return result.type === "cancel" || result.type === "dismiss"
      ? {}
      : { error: "Connexion annulée." };
  }

  return createSessionFromUrl(result.url);
}

/** Envoie un code à 6 chiffres par e-mail (Supabase Cloud). */
export async function sendEmailCode(email: string): Promise<AuthResult> {
  const { error } = await supabaseAuth.auth.signInWithOtp({
    email: email.trim(),
    options: { shouldCreateUser: true },
  });
  if (error) return { error: authError(error.message) };
  return {};
}

/** Vérifie le code reçu et ouvre la session Cloud. Le profil est écrit sur l'école. */
export async function verifyEmailCode(email: string, token: string): Promise<AuthResult> {
  const { data, error } = await supabaseAuth.auth.verifyOtp({
    email: email.trim(),
    token: token.trim(),
    type: "email",
  });
  if (error) return { error: authError(error.message) };
  bindCloudSessionToDataClient(data.session);
  if (data.user) await ensureProfile(data.user);
  return {};
}

/** Traite l’URL de retour OAuth (tokens ou code PKCE) sur le Cloud. */
export async function createSessionFromUrl(url: string): Promise<AuthResult> {
  const { params, errorCode } = QueryParams.getQueryParams(url);
  if (errorCode) return { error: authError(String(errorCode)) };

  const accessToken = params.access_token;
  const refreshToken = params.refresh_token;
  const code = params.code;

  if (code) {
    const { data, error } = await supabaseAuth.auth.exchangeCodeForSession(code);
    if (error) return { error: authError(error.message) };
    bindCloudSessionToDataClient(data.session);
    if (data.user) await ensureProfile(data.user);
    return {};
  }

  if (accessToken && refreshToken) {
    const { data, error } = await supabaseAuth.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) return { error: authError(error.message) };
    bindCloudSessionToDataClient(data.session);
    if (data.user) await ensureProfile(data.user);
    return {};
  }

  return { error: "Réponse de connexion invalide." };
}

export function getAuthRedirectUri() {
  return redirectTo;
}

export async function signOut(): Promise<void> {
  await supabaseAuth.auth.signOut();
  bindCloudSessionToDataClient(null);
}

export async function fetchProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase.from("users").select("*").eq("id", userId).maybeSingle();
  if (error || !data) return null;
  const row = data as Record<string, unknown>;
  return {
    id: String(row.id),
    email: typeof row.email === "string" ? row.email : null,
    username: typeof row.username === "string" ? row.username : null,
    role: typeof row.role === "string" ? row.role : null,
    avatar_url: typeof row.avatar_url === "string" ? row.avatar_url : null,
    created_at: typeof row.created_at === "string" ? row.created_at : null,
  };
}

export function watchSession(onChange: (session: Session | null) => void) {
  void supabaseAuth.auth.getSession().then(({ data }) => {
    bindCloudSessionToDataClient(data.session);
    onChange(data.session);
  });
  const { data } = supabaseAuth.auth.onAuthStateChange((_event, session) => {
    bindCloudSessionToDataClient(session);
    onChange(session);
  });
  return () => data.subscription.unsubscribe();
}

/** Noms candidats uniques (évite users_username_lower_idx). */
function usernameCandidates(user: User): string[] {
  const meta = user.user_metadata ?? {};
  const shortId = user.id.replace(/-/g, "").slice(0, 6);
  const emailLocal = user.email?.split("@")[0] ?? null;
  const raw = [
    emailLocal,
    stringMeta(meta.username),
    stringMeta(meta.preferred_username),
    stringMeta(meta.full_name)?.split(/\s+/)[0],
    stringMeta(meta.name)?.split(/\s+/)[0],
  ];
  const cleaned = raw
    .map((value) =>
      value
        ? value
            .toLowerCase()
            .replace(/[^a-z0-9._-]/g, "")
            .replace(/^[._-]+|[._-]+$/g, "")
            .slice(0, 24)
        : null,
    )
    .filter((value): value is string => !!value);

  const out: string[] = [];
  for (const base of cleaned) {
    out.push(base, `${base}_${shortId}`);
  }
  if (emailLocal) {
    const local = emailLocal.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 24);
    if (local) out.push(local, `${local}_${shortId}`);
  }
  out.push(`user_${shortId}`);
  return [...new Set(out)];
}

/** Crée / met à jour le profil sur le serveur ÉCOLE (données). */
export async function ensureProfile(user: User) {
  const names = usernameCandidates(user);
  const preferredUsername = names[0] ?? null;
  const avatarUrl =
    stringMeta(user.user_metadata?.avatar_url) ?? stringMeta(user.user_metadata?.picture) ?? null;

  // RPC école — doit gérer collision username (ré-exécuter hybrid_auth_test.sql)
  const { error: rpcError } = await supabase.rpc("ensure_app_user", {
    p_id: user.id,
    p_email: user.email,
    p_username: preferredUsername,
    p_avatar_url: avatarUrl,
  });

  if (!rpcError) return;

  if (isJwtKeyError(rpcError)) {
    console.warn("[auth] ensure_app_user:", JWT_MISMATCH_MESSAGE);
  } else {
    console.warn("[auth] ensure_app_user:", rpcError.message);
  }

  const { data: existing } = await supabase
    .from("users")
    .select("id, username, email, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  if (!existing) {
    const createdAt = new Date().toISOString();
    let lastError: string | null = null;

    for (const username of names) {
      const { error } = await supabase.from("users").insert({
        id: user.id,
        email: user.email,
        username,
        avatar_url: avatarUrl,
        created_at: createdAt,
      });
      if (!error) return;
      lastError = error.message;
      if (isJwtKeyError(error)) {
        console.warn("[auth] ensureProfile insert:", JWT_MISMATCH_MESSAGE);
        return;
      }
      if (/username|unique/i.test(error.message)) continue;
      break;
    }
    if (lastError) console.warn("[auth] ensureProfile insert:", lastError);
    return;
  }

  const patch: {
    email?: string | null;
    username?: string | null;
    avatar_url?: string | null;
  } = {};
  if (!existing.email && user.email) patch.email = user.email;
  if (!existing.username) {
    for (const username of names) {
      const { error } = await supabase
        .from("users")
        .update({ username, ...(patch.email ? { email: patch.email } : {}) })
        .eq("id", user.id);
      if (!error) {
        patch.email = undefined;
        break;
      }
      if (!/username|unique/i.test(error.message)) break;
    }
  }
  if (!existing.avatar_url && avatarUrl) patch.avatar_url = avatarUrl;
  if (Object.keys(patch).length > 0) {
    await supabase.from("users").update(patch).eq("id", user.id);
  }
}

export function profileAvatar(profile: UserProfile | null, session: Session | null): string | null {
  if (profile?.avatar_url) return profile.avatar_url;
  const meta = session?.user.user_metadata;
  return stringMeta(meta?.avatar_url) ?? stringMeta(meta?.picture);
}

export function profileDisplayName(profile: UserProfile | null, session: Session | null): string {
  return (
    profile?.username ||
    stringMeta(session?.user.user_metadata?.full_name) ||
    stringMeta(session?.user.user_metadata?.name) ||
    profile?.email ||
    session?.user.email ||
    "Compte"
  );
}

export function profileInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || "?";
}

function stringMeta(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function authError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("provider is not enabled")) {
    return "Ce fournisseur n’est pas activé dans Supabase Cloud (Authentication → Providers).";
  }
  if (text.includes("rate limit") || text.includes("over_email_send_rate_limit")) {
    return "Trop de codes envoyés. Réessayez dans une minute.";
  }
  if (text.includes("expired") || text.includes("otp_expired")) {
    return "Ce code a expiré. Demandez-en un nouveau.";
  }
  if (text.includes("invalid") && (text.includes("otp") || text.includes("token"))) {
    return "Code incorrect.";
  }
  if (text.includes("redirect")) {
    return "URL de redirection refusée. Ajoutez-la dans Supabase Cloud → Authentication → URL Configuration.";
  }
  if (text.includes("username_taken") || text.includes("users_username_lower")) {
    return "Ce nom est déjà utilisé.";
  }
  return message;
}
