/** « Chrome sur Windows » à partir du navigateur annoncé. */
export function deviceLabel(ua: string | null | undefined): string {
  if (!ua) return "Appareil inconnu";
  const browser =
    /Edg(A|iOS)?\//.test(ua) ? "Edge"
    : /OPR\/|Opera/.test(ua) ? "Opera"
    : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /Chrome|CriOS/.test(ua) ? "Chrome"
    : /Safari/.test(ua) ? "Safari"
    : "Navigateur";
  const os =
    /iPhone/.test(ua) ? "iPhone"
    : /iPad/.test(ua) ? "iPad"
    : /Android/.test(ua) ? "Android"
    : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "Mac"
    : /CrOS/.test(ua) ? "Chromebook"
    : /Linux/.test(ua) ? "Linux"
    : null;
  return os ? `${browser} sur ${os}` : browser;
}
export const isPhone = (ua: string | null | undefined) => /iPhone|Android.*Mobile/.test(ua ?? "");
