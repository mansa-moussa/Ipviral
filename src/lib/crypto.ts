import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

// Chiffrement des clés API fournisseurs au repos (AES-256-GCM).
// ENCRYPTION_KEY = 32 octets en base64 : `openssl rand -base64 32`
// Toute valeur de 32+ caractères est acceptée : elle est dérivée en clé 256 bits par SHA-256.
export function encryptionKey(raw = process.env.ENCRYPTION_KEY ?? "") {
  if (raw.length < 32) throw new Error("ENCRYPTION_KEY manquant ou trop court (32+ caractères)");
  return createHash("sha256").update(raw, "utf8").digest();
}
const key = () => encryptionKey();

export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), data.toString("base64")].join(":");
}

export function decrypt(enc: string) {
  const [v, iv, tag, data] = enc.split(":");
  if (v !== "v1") throw new Error("format de chiffrement inconnu");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
}

/** Mots de passe des proxies. Les anciens, enregistrés en clair, restent lisibles jusqu'à leur chiffrement par la tâche quotidienne. */
export const isSealed = (s: string) => /^v1:[^:]+:[^:]+:/.test(s);
export const unseal = (s: string) => (isSealed(s) ? decrypt(s) : s);

export const maskKey = (k: string) => (k.length <= 8 ? "••••" : `${k.slice(0, 4)}••••${k.slice(-4)}`);
