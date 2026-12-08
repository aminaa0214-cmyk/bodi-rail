/**
 * Сайт 3 хэсэгтэй: нийтийн сайт (bodirail.mn), Портал (portal.bodirail.mn), Вэб админ (admin.bodirail.mn).
 * Нэг код, нэг deploy. proxy.ts хүсэлтийн хостыг харж app/portal эсвэл app/admin руу дотооддоо чиглүүлнэ.
 *
 * NEXT_PUBLIC_PORTAL_HOST / NEXT_PUBLIC_ADMIN_HOST тохируулаагүй үед (localhost, Vercel preview)
 * тухайн хэсэг /portal, /admin замаар ажиллана. Тохируулсан үед (production) өөрийн дэд домэйн дээр
 * угтваргүй (/tsag, /news) ажиллана. Тиймээс хэсэг доторх холбоос бүрийг portal(), admin()-ээр бичнэ.
 */

export const PORTAL_HOST = process.env.NEXT_PUBLIC_PORTAL_HOST || "";
export const ADMIN_HOST = process.env.NEXT_PUBLIC_ADMIN_HOST || "";

const join = (base: string, path: string) => {
  const p = !path || path === "/" ? "" : path.startsWith("/") || path.startsWith("?") || path.startsWith("#") ? path : `/${path}`;
  if (base) return `${base}${p}`;
  return p.startsWith("/") ? p : `/${p}`;
};

/** Портал доторх холбоос: portal("/tsag") → "/tsag" (portal.bodirail.mn) эсвэл "/portal/tsag" */
export const portal = (path = "") => join(PORTAL_HOST ? "" : "/portal", path);

/** Вэб админ доторх холбоос: admin("/news") → "/news" (admin.bodirail.mn) эсвэл "/admin/news" */
export const admin = (path = "") => join(ADMIN_HOST ? "" : "/admin", path);

/** Өөр хэсгээс (нийтийн сайт, и-мэйл) порталын бүтэн хаяг руу холбох */
export const portalUrl = (path = "", origin = "") => (PORTAL_HOST ? `https://${PORTAL_HOST}${portal(path)}` : `${origin}${portal(path)}`);

/** Өөр хэсгээс Вэб админы бүтэн хаяг руу холбох */
export const adminUrl = (path = "", origin = "") => (ADMIN_HOST ? `https://${ADMIN_HOST}${admin(path)}` : `${origin}${admin(path)}`);

/**
 * Өгөгдлийн санд хадгалсан мэдэгдлийн холбоосыг (хуучин "/dotood/tsag?p=…" эсвэл шинэ "/tsag?p=…")
 * одоогийн порталын хаяг болгоно.
 */
export const portalLink = (stored: string | null | undefined) => portal(portalLinkPath(stored));

/** "/dotood/tsag?p=…" эсвэл "/portal/tsag?p=…" → "/tsag?p=…" (порталын доторх зам) */
export const portalLinkPath = (stored: string | null | undefined) => (stored ?? "").replace(/^\/(dotood|portal)(?=\/|\?|$)/, "") || "/";
