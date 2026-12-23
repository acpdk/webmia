/** Attack: none, it holds constants */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "media-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join("; ");

export const SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin",
});

/** Without it, a browser guesses for how long a page is good from the date of its file. */
export const REVALIDATE = "no-cache";
export const IMMUTABLE = "public, max-age=31536000, immutable";

function cloudflareHeaders() {
  const lines = Object.entries(SECURITY_HEADERS).map(([name, value]) => `  ${name}: ${value}`);
  return `/*\n${lines.join("\n")}\n\n/_astro/*\n  Cache-Control: ${IMMUTABLE}\n`;
}

/** X-Forwarded-Proto avoids a redirect loop when the host ends TLS in a proxy. */
function apacheHeaders() {
  const lines = Object.entries(SECURITY_HEADERS).map(
    ([name, value]) => `  Header always set ${name} "${value}"`,
  );
  return `ErrorDocument 404 /404.html

<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{HTTPS} !=on
  RewriteCond %{HTTP:X-Forwarded-Proto} !=https
  RewriteCond %{REQUEST_URI} !^/\\.well-known/
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
</IfModule>

<IfModule mod_headers.c>
${lines.join("\n")}
  Header set Cache-Control "${REVALIDATE}"
  <If "%{REQUEST_URI} =~ m#^/_astro/#">
    Header set Cache-Control "${IMMUTABLE}"
  </If>
</IfModule>
`;
}

/** The file that tells each host which headers to send. None when `webmia pack` will add it. */
export function headersFile(target) {
  if (target === "files") {
    return undefined;
  }
  return target === "cloudflare"
    ? { path: "_headers", content: cloudflareHeaders() }
    : { path: ".htaccess", content: apacheHeaders() };
}
