import { absolute, isPreview } from "../lib/site.ts";

// A preview stays crawlable so that search engines can read its noindex.
export const GET = () =>
  new Response(`User-agent: *\nAllow: /\n${isPreview ? "" : `\nSitemap: ${absolute("/sitemap.xml")}\n`}`);
