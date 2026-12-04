import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * /admin болон /dotood (ажилтны дотоод систем) хуудсуудад Supabase-ийн нэвтрэлтийн session-ийг шинэчилж,
 * нэвтрээгүй бол тухайн хэсгийн нэвтрэх хуудас руу шилжүүлнэ.
 * Энэ нь зөвхөн урьдчилсан шалгалт. Жинхэнэ эрхийн шалгалт нь lib/admin.ts (requireAdmin), lib/staff.ts (requireStaff) болон RLS.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const area = request.nextUrl.pathname.startsWith("/dotood") ? "/dotood" : "/admin";
  const isLogin = request.nextUrl.pathname === `${area}/login`;

  if (!data?.claims && !isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = `${area}/login`;
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/dotood", "/dotood/:path*"],
};
