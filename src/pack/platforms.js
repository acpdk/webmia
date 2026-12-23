/** Attack: none, site-file.js has already checked the only value it gets */
import { WebmiaError } from "../envelope.js";
import { CONTENT_SECURITY_POLICY, headersFile, IMMUTABLE, REVALIDATE, SECURITY_HEADERS } from "../headers.js";

const headers = Object.entries(SECURITY_HEADERS);
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

const pairs = (entries) => entries.map(([key, value]) => ({ key, value }));
const cached = [["Cache-Control", IMMUTABLE]];

const vercel = json({
  $schema: "https://openapi.vercel.sh/vercel.json",
  framework: null,
  trailingSlash: true,
  headers: [
    { source: "/(.*)", headers: pairs(headers) },
    { source: "/_astro/(.*)", headers: pairs(cached) },
  ],
});

const firebase = json({
  hosting: {
    public: "public",
    ignore: ["**/.*"],
    trailingSlash: true,
    headers: [
      { source: "**", headers: pairs(headers) },
      { source: "/_astro/**", headers: pairs(cached) },
    ],
  },
});

const azure = json({
  trailingSlash: "always",
  globalHeaders: SECURITY_HEADERS,
  routes: [{ route: "/_astro/*", headers: Object.fromEntries(cached) }],
  responseOverrides: { 404: { rewrite: "/404.html" } },
  mimeTypes: { ".avif": "image/avif", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json" },
});

const escapeXml = (text) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/** Types that some versions of IIS do not know, and then refuse to serve. */
const IIS_TYPES = {
  ".avif": "image/avif",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".gltf": "model/gltf+json",
  ".glb": "model/gltf-binary",
};

const iis = `<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <httpErrors errorMode="Custom" existingResponse="Replace">
      <remove statusCode="404" />
      <error statusCode="404" path="404.html" responseMode="File" />
    </httpErrors>
    <httpProtocol>
      <customHeaders>
${headers.map(([name, value]) => `        <add name="${name}" value="${escapeXml(value)}" />`).join("\n")}
      </customHeaders>
    </httpProtocol>
    <staticContent>
      <clientCache cacheControlMode="DisableCache" />
${Object.entries(IIS_TYPES)
  .map(
    ([extension, type]) =>
      `      <remove fileExtension="${extension}" />\n      <mimeMap fileExtension="${extension}" mimeType="${type}" />`,
  )
  .join("\n")}
    </staticContent>
  </system.webServer>
  <location path="_astro">
    <system.webServer>
      <staticContent>
        <clientCache cacheControlMode="UseMaxAge" cacheControlMaxAge="365.00:00:00" />
      </staticContent>
    </system.webServer>
  </location>
</configuration>
`;

const nginxHeaders = (indent) =>
  headers.map(([name, value]) => `${indent}add_header ${name} "${value}" always;`).join("\n");

/** A location with a header of its own forgets those of the server, so they are repeated. */
const nginx = (host) => `server {
    listen 80;
    listen [::]:80;
    server_name ${host};
    location /.well-known/acme-challenge/ { root /var/www/${host}; }
    location / { return 301 https://$host$request_uri; }
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name ${host};
    root /var/www/${host};
    index index.html;
    error_page 404 /404.html;

    # Set the paths that your certificate tool gives you.
    ssl_certificate     /etc/letsencrypt/live/${host}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${host}/privkey.pem;

${nginxHeaders("    ")}
    add_header Cache-Control "${REVALIDATE}";

    location / { try_files $uri $uri/ =404; }

    location /_astro/ {
${nginxHeaders("        ")}
        add_header Cache-Control "${IMMUTABLE}";
    }
}
`;

/** GitHub Pages sends no headers of ours, so each page carries the part of the policy that a page can. */
function withPolicy(html) {
  const policy = CONTENT_SECURITY_POLICY.replace(/; frame-ancestors [^;]+/, "");
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}">`;
  const changed = html.replace(/<meta charset=(["']?)utf-8\1\s*\/?>/i, (charset) => charset + meta);
  if (changed === html) {
    throw new WebmiaError('A page without <meta charset="utf-8"> cannot carry its security policy');
  }
  return changed;
}

function githubPages(host) {
  const files = { ".nojekyll": "" };
  return host.endsWith(".github.io") ? files : { ...files, CNAME: `${host}\n` };
}

/**
 * What each platform needs besides the site. `folder` is where the pages go inside the package, and
 * `config` gives the files to add, with their content.
 */
export const PLATFORMS = {
  cloudflare: {
    config: () => own("cloudflare"),
    upload: "Cloudflare dashboard, Workers & Pages, Create, Upload assets: drop the .zip.",
  },
  netlify: {
    config: () => own("cloudflare"),
    upload: "https://app.netlify.com/drop: drop the folder.",
  },
  vercel: {
    config: () => ({ "vercel.json": vercel }),
    upload: "In the folder: npx vercel deploy, and npx vercel deploy --prod once the preview is right.",
  },
  "github-pages": {
    config: githubPages,
    page: withPolicy,
    upload:
      "Push the folder's content, with .nojekyll, to a repository, and choose its branch in Settings, Pages. It needs a domain of its own or a repository called <user>.github.io.",
  },
  firebase: {
    folder: "public",
    config: () => ({ "firebase.json": firebase }),
    upload: "In the folder: npx firebase-tools deploy --only hosting --project <project>.",
  },
  azure: {
    config: () => ({ "staticwebapp.config.json": azure }),
    upload: "In the folder: npx @azure/static-web-apps-cli deploy . --env production.",
  },
  apache: {
    config: () => own("sftp"),
    upload:
      "Any hosting with Apache or LiteSpeed, such as those with cPanel or Plesk: in the file manager, open the public folder (public_html, httpdocs or www), upload the .zip and extract it there. .htaccess is a hidden file: check that it arrived.",
  },
  nginx: {
    folder: "public",
    config: (host) => ({ "nginx.conf": nginx(host) }),
    upload: "Copy public/ to the root that nginx.conf names, and add nginx.conf to the server's sites.",
  },
  iis: {
    config: () => ({ "web.config": iis }),
    upload: "Copy everything to the site's folder in IIS, and turn on its redirection to HTTPS.",
  },
};

function own(target) {
  const { path, content } = headersFile(target);
  return { [path]: content };
}
