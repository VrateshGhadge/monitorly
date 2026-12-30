export function isSafeMonitorUrl(url: string): boolean {
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(url);
  } catch {
    return false;
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return false;
  }

  if (parsedUrl.username || parsedUrl.password) {
    return false;
  }

  // Drop trailing dots so "localhost." is treated the same as "localhost"
  const hostname = parsedUrl.hostname.toLowerCase().replace(/\.+$/, "");

  if (!hostname) {
    return false;
  }

  // Block localhost and local domains
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local")
  ) {
    return false;
  }

  // Block IPv4 addresses
  const ipv4 = hostname.match(
    /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/
  );

  if (ipv4) {
    const [, a, b, c, d] = ipv4.map(Number);

    if (
      a === 0 ||
      a === 10 ||
      (a === 100 && b >= 64 && b <= 127) ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return false;
    }
  }

  // Block all IPv6 literals (URL.hostname keeps the brackets, e.g. "[::1]")
  if (hostname.startsWith("[")) {
    return false;
  }

  return true;
}