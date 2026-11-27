import { NextResponse, type NextRequest } from "next/server";

/**
 * 모든 요청에 지금 주소(x-yp-path)를 붙여 서버 화면이 알 수 있게 한다
 * (로그인 뒤 돌아올 곳 continue, 이전 화면으로 돌아가기 등).
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-yp-path", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/|images/|favicon\\.svg).*)"],
};
