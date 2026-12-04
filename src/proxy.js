import { NextResponse } from "next/server";

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "https://domain-frontend-temanmu.com",
];

export function proxy(request) {
  const origin = request.headers.get("origin");
  const isAllowed = origin && allowedOrigins.includes(origin);

  const corsHeaders = {
    ...(isAllowed && {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Credentials": "true",
    }),
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };

  // Preflight: balas langsung, jangan diteruskan ke route
  if (request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: corsHeaders });
  }

  const response = NextResponse.next();
  Object.entries(corsHeaders).forEach(([k, v]) => response.headers.set(k, v));
  return response;
}

export const config = {
  matcher: "/api/:path*",
};