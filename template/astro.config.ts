import { defineConfig } from "astro/config";
import { site } from "./src/lib/site.ts";

export default defineConfig({
  site: site.site.url,
  output: "static",
  trailingSlash: "always",
  build: { format: "directory", inlineStylesheets: "never" },
  // The content security policy blocks inline code, so every asset stays a file.
  // The minifier folds animation-timeline into animation, and browsers then drop the whole rule.
  vite: { build: { assetsInlineLimit: 0, cssMinify: false } },
});
