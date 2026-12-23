# Uploading by hand

First `webmia build`, `webmia verify --browser` and `webmia pack <platform>`. Panels change: if a name is
not there, look for the nearest one and say so. Afterwards, always `webmia deploy verify`.

| Platform | Package | Steps |
|---|---|---|
| **Netlify** | `release/netlify/` | https://app.netlify.com/drop, drop the folder, sign in to keep it [1]. Domain in Domain management |
| **Vercel** | `release/vercel/` | In the folder: `npx vercel deploy`, look at the preview, `npx vercel deploy --prod`. Domain in Settings, Domains |
| **Cloudflare** | `release/cloudflare.zip` | Workers & Pages, create, upload assets. Better `deploy.target: cloudflare`, with rollback |
| **GitHub Pages** | `release/github-pages/` | Its content, `.nojekyll` included, to a branch; Settings, Pages, choose the branch, the domain and Enforce HTTPS [2] |
| **Firebase** | `release/firebase/` | In the folder: `npx firebase-tools login`, then `npx firebase-tools deploy --only hosting --project <project>` |
| **Azure Static Web Apps** | `release/azure/` | In the folder: `npx @azure/static-web-apps-cli deploy . --env production` |
| **cPanel, Plesk, DirectAdmin, LiteSpeed** | `release/apache.zip` | File manager, public folder (`public_html`, `httpdocs`), copy what is there, upload the `.zip`, extract it, delete the `.zip`. Turn on the free certificate first: `.htaccess` sends everyone to HTTPS |
| **Own server, nginx** | `release/nginx/` | Copy `public/` to the root named in `nginx.conf`, get the certificate, add the file to the sites, `nginx -t`, reload |
| **Windows, IIS** | `release/iis/` | Copy it to the site's folder; turn on HTTPS and its redirection |
| **Another static host** | `release/netlify/` | Many read `_headers`. If it does not, copy the headers from that file to its panel |

A host with WordPress or another site in the same folder: do not extract over it. Use a subdomain or an
empty folder until the user decides.

The free addresses of a platform (`*.netlify.app`, `*.vercel.app`) go in `site.url` before the real build:
canonical links and the sitemap use it.

## Sources

Last verified: 2026-12-23.

1. https://docs.netlify.com/start/quickstarts/netlify-drop-quickstart/
2. https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
3. Vercel's settings: https://vercel.com/docs/project-configuration/vercel-json
4. Azure's settings: https://learn.microsoft.com/en-us/azure/static-web-apps/configuration
5. Firebase's settings: https://firebase.google.com/docs/hosting/full-config
