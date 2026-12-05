const SITE_ORIGIN = "https://wagmiclub.co.uk";

export function safeReturnPath(value: string | string[] | undefined, fallback = "/dashboard"): string {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\r\n]/.test(value)
  ) {
    return fallback;
  }
  const parsed = new URL(value, SITE_ORIGIN);
  return parsed.origin === SITE_ORIGIN ? `${parsed.pathname}${parsed.search}${parsed.hash}` : fallback;
}
