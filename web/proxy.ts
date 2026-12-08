import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_HOST, PORTAL_HOST, admin, adminUrl, portal, portalUrl } from "@/lib/areas";

type Area = "portal" | "admin";

/**
 * Хүсэлтийг аль хэсэгт хамаарахыг тодорхойлно (lib/areas.ts):
 *   portal.bodirail.mn/tsag  → app/portal/tsag   (дотооддоо rewrite, хаяг нь өөрчлөгдөхгүй)
 *   admin.bodirail.mn/news   → app/admin/news
 *   bodirail.mn/...          → нийтийн сайт. Хуучин /dotood, /admin холбоосыг шинэ хаяг руу шилжүүлнэ.
 * Дэд домэйн тохируулаагүй үед (localhost, preview) /portal, /admin замаар шууд ажиллана.
 *
 * Портал, Вэб админ хэсэгт Supabase-ийн session-ийг шинэчилж, нэвтрээгүй бол тухайн хэсгийн нэвтрэх хуудас руу шилжүүлнэ.
 * Энэ нь зөвхөн урьдчилсан шалгалт. Жинхэнэ эрхийн шалгалт нь lib/admin.ts, lib/staff.ts болон RLS.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const strip = (prefix: string) => pathname.slice(prefix.length) || "/";
  const under = (prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

  let area: Area | null = null;
  let internal = pathname;

  if (PORTAL_HOST && host === PORTAL_HOST) {
    // portal.bodirail.mn/portal/… эсвэл /dotood/… гэж орвол цэвэр хаяг руу
    for (const prefix of ["/portal", "/dotood"]) if (under(prefix)) return redirect(request, portal(strip(prefix)) + search);
    area = "portal";
    internal = pathname === "/" ? "/portal" : `/portal${pathname}`;
  } else if (ADMIN_HOST && host === ADMIN_HOST) {
    if (under("/admin")) return redirect(request, admin(strip("/admin")) + search);
    area = "admin";
    internal = pathname === "/" ? "/admin" : `/admin${pathname}`;
  } else {
    // Нийтийн сайтын хост (bodirail.mn, *.vercel.app, localhost)
    if (under("/dotood")) return redirect(request, portalUrl(strip("/dotood"), request.nextUrl.origin) + search);
    if (under("/portal")) {
      if (PORTAL_HOST) return redirect(request, portalUrl(strip("/portal")) + search);
      area = "portal";
    } else if (under("/admin")) {
      if (ADMIN_HOST) return redirect(request, adminUrl(strip("/admin")) + search);
      area = "admin";
    } else {
      return NextResponse.next();
    }
  }

  const rewriteTo = internal !== pathname ? new URL(internal + search, request.url) : null;
  const pass = () => (rewriteTo ? NextResponse.rewrite(rewriteTo, { request }) : NextResponse.next({ request }));
  let response = pass();

  const supabase = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = pass();
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const isLogin = internal === `/${area}/login`;

  if (!data?.claims && !isLogin) {
    return redirect(request, area === "portal" ? portal("/login") : admin("/login"));
  }

  return response;
}

/** Харьцангуй замыг хэрэглэгчийн орсон хост (portal.bodirail.mn гэх мэт) дээр нь шилжүүлнэ */
function redirect(request: NextRequest, to: string) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return NextResponse.redirect(new URL(to, host ? `${proto}://${host}` : request.url));
}

export const config = {
  // Статик файл (_next, зураг, favicon), API-аас бусад бүх хүсэлт
  matcher: ["/((?!_next/static|_next/image|api/|.*\\.[a-zA-Z0-9]+$).*)"],
};
