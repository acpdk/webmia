import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after } from "node:test";
import { browserProblems } from "../../src/verify/browser.js";

/** Opens one page after another in a browser and says what these rules find in each. */
export async function pageChecker(defaultRules) {
  const base = await mkdtemp(join(tmpdir(), "webmia-layout-"));
  after(() => rm(base, { recursive: true }));
  let pages = 0;
  return {
    base,
    lastScreenshots: () => join(base, `screenshots-${pages}`),
    async layoutOf({
      body,
      css = "",
      header = "",
      direction = "ltr",
      files = {},
      about,
      rules = defaultRules,
    }) {
      pages += 1;
      const dist = join(base, String(pages));
      await mkdir(dist);
      const html = `<!doctype html><html lang="en" dir="${direction}"><head><title>Test</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="/page.css"></head><body>${header}<main><h1>Title</h1>${body}</main></body></html>`;
      const written = {
        "index.html": html,
        "page.css": `body { margin: 0; background: #fff; color: #111; } ${css}`,
        ...files,
      };
      for (const [name, content] of Object.entries(written)) await writeFile(join(dist, name), content);
      const { problems } = await browserProblems({
        origin: "https://example.com",
        dist,
        files: Object.keys(written).map((path) => ({ path })),
        addresses: ["/"],
        about,
        screenshots: join(base, `screenshots-${pages}`),
      });
      return problems
        .filter(({ rule }) => rules.includes(rule))
        .map(({ rule, detail }) => `${rule}: ${detail}`);
    },
  };
}
