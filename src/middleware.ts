import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const sessionFromQuery = request.nextUrl.searchParams.get("session");
  const sessionFromCookie = request.cookies.get("skedul_session")?.value;
  const token = sessionFromQuery || sessionFromCookie;

  const requestHeaders = new Headers(request.headers);
  if (token) {
    requestHeaders.set("x-session-token", token);
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  if (sessionFromQuery) {
    response.cookies.set("skedul_session", sessionFromQuery, {
      path: "/",
      sameSite: "none",
      secure: true,
      maxAge: 30 * 86400,
    });
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static files and images
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
