export const DEFAULT_PASSWORD_PEMBELI = "12345";

export function buildLoginUrl() {
  const appUrl = process.env.APP_URL || "http://localhost:3000";
  return `${appUrl.replace(/\/$/, "")}/authentication/login`;
}
