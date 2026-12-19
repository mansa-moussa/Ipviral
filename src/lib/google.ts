import { appUrl } from "@/lib/env";
export const googleEnabled = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const googleRedirectUri = () => `${appUrl()}/api/auth/google/callback`;
export const G_COOKIE = "g_oauth";
export const G_COOKIE_PATH = "/api/auth/google";
