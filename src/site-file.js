import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { badInput } from "./envelope.js";
import { isInside, isSafeRelativePath } from "./paths.js";

export const SITE_FILE = "site.yaml";

const text = (max) => z.string().trim().min(1).max(max);
const country = z.string().refine(isCountry, "use a two-letter ISO 3166-1 code in capitals, such as MX");
const pagePath = z
  .string()
  .regex(
    /^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/,
    "use lowercase words and hyphens, ending in /, such as /about-us/",
  );

const remoteFolder = z
  .string()
  .max(500)
  .refine((path) => isSafeRelativePath(path.replace(/^\//, "").replace(/\/$/, "")), {
    message: "name a folder, not the root, without . or .. parts",
  })
  .transform((path) => path.replace(/\/$/, ""));

const httpsUrl = z.url({ protocol: /^https$/ });
const origin = httpsUrl
  .refine((url) => new URL(url).origin === url.replace(/\/$/, ""), "use only https:// and the domain")
  .transform((url) => url.replace(/\/$/, ""));

const site = z.strictObject({
  name: z
    .string()
    .max(54)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "use lowercase words and hyphens"),
  title: text(60),
  description: text(200),
  url: origin,
  language: z.string().refine(isLanguageTag, "use a BCP 47 tag such as en, es-MX or ar"),
  owner: z.strictObject({ name: text(120), email: z.email(), phone: text(40).optional() }),
});

const strategy = z.strictObject({
  audience: text(500),
  goal: text(500),
  primary_action: z.strictObject({
    label: text(40),
    href: z
      .string()
      .regex(/^(?:\/(?!\/)|#|mailto:|tel:|https:\/\/)/, "use a page, mailto:, tel: or https:// link"),
  }),
});

const page = z.strictObject({
  path: pagePath,
  title: text(70),
  description: text(170),
  purpose: text(500),
  index: z.boolean().default(true),
});

const design = z.strictObject({
  idea: text(500),
  // `type` is for a site that is only letters by choice: its first screen needs no picture.
  imagery: z.enum(["photos", "renders", "illustration", "type"]).default("photos"),
  avoid: z.array(text(200)).max(20),
});

const legal = z.strictObject({
  operator_country: country,
  audience: z.union([z.literal("worldwide"), z.array(country).min(1).max(250)]),
  privacy_page: pagePath,
  notice_page: pagePath,
  reviewed_by_professional: z.boolean(),
});

const sftp = z
  .strictObject({
    host: z.hostname(),
    port: z.int().min(1).max(65535).default(22),
    user: text(100),
    host_key: z
      .string()
      .regex(/^SHA256:[A-Za-z0-9+/]{43}$/, "use the SHA256:… fingerprint")
      .optional(),
    remote_path: remoteFolder,
    state_path: remoteFolder,
    preview_path: remoteFolder.optional(),
    preview_url: origin.optional(),
  })
  .superRefine((value, context) => {
    const complain = (path, message) => context.addIssue({ code: "custom", path: [path], message });
    const publicPaths = [value.remote_path, value.preview_path].filter(Boolean);
    if (new Set([...publicPaths, value.state_path].map((path) => path.startsWith("/"))).size > 1) {
      complain("remote_path", "write every folder from the root (/) or every folder from the login folder");
      return;
    }
    if (publicPaths.some((path) => isInside(value.state_path, path) || isInside(path, value.state_path))) {
      complain("state_path", "must be outside the public folders: it holds backups");
    }
    if (value.preview_path && isSameOrNested(value.preview_path, value.remote_path)) {
      complain("preview_path", "must be separate from remote_path, on its own subdomain");
    }
    if (Boolean(value.preview_path) !== Boolean(value.preview_url)) {
      complain("preview_url", "preview_path and preview_url go together");
    }
  });

const deploy = z.discriminatedUnion("target", [
  z.strictObject({ target: z.literal("cloudflare"), custom_domain: z.boolean() }),
  z.strictObject({ target: z.literal("sftp"), sftp }),
  // Uploaded by hand: webmia pack leaves it ready for each platform.
  z.strictObject({ target: z.literal("files") }),
]);

const siteFile = z
  .strictObject({
    version: z.literal(1),
    // An example has an invented business: every page says so, and its facts need nobody to confirm them.
    content: z.enum(["real", "example"]).default("real"),
    site,
    facts: z.array(text(300)).max(500).default([]),
    strategy,
    pages: z.array(page).min(1).max(200),
    design,
    legal,
    deploy,
  })
  .superRefine((value, context) => {
    const paths = value.pages.map((entry) => entry.path);
    const complain = (path, message) => context.addIssue({ code: "custom", path, message });
    if (new Set(paths).size !== paths.length) {
      complain(["pages"], "two pages share a path");
    }
    if (!paths.includes("/")) {
      complain(["pages"], "the home page / is missing");
    }
    if (paths.includes("/404/")) {
      complain(["pages"], "the error page is built in: remove /404/");
    }
    for (const key of ["privacy_page", "notice_page"]) {
      if (!paths.includes(value.legal[key]) || value.legal[key] === "/") {
        complain(["legal", key], "must be one of the pages, other than the home page");
      }
    }
    const { host } = new URL(value.site.url);
    if (value.deploy.custom_domain === false && !isWorkersAddress(host, value.site.name)) {
      const address = `https://${value.site.name}.<subdomain>.workers.dev`;
      complain(["site", "url"], `must be ${address} when custom_domain is false`);
    }
    if (value.legal.privacy_page === value.legal.notice_page) {
      complain(["legal", "notice_page"], "must be a different page from privacy_page");
    }
  });

// Codes that Intl names although no country has them.
const NOT_COUNTRIES = new Set(["EU", "EZ", "UN", "XA", "XB", "ZZ"]);

function isCountry(code) {
  if (!/^[A-Z]{2}$/.test(code) || NOT_COUNTRIES.has(code)) {
    return false;
  }
  // Current codes stay as they are; UK, for one, becomes GB.
  const isCurrent = new Intl.Locale(`und-${code}`).region === code;
  const names = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
  return isCurrent && names.of(code) !== undefined;
}

function isLanguageTag(tag) {
  try {
    return Intl.getCanonicalLocales(tag)[0] === tag;
  } catch {
    return false;
  }
}

const isWorkersAddress = (host, name) =>
  host.startsWith(`${name}.`) && /^[^.]+\.[^.]+\.workers\.dev$/.test(host);

const isSameOrNested = (left, right) => isInside(left, right) || isInside(right, left);

/** Checks the text of a site file and returns its data, with defaults filled in. */
export function parseSite(source, name = SITE_FILE) {
  let data;
  try {
    data = parse(source);
  } catch (cause) {
    throw badInput(`${name} is not valid YAML: ${cause.message}`, { cause });
  }
  const result = siteFile.safeParse(data);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join(".") || "file"}: ${issue.message}`,
    );
    throw badInput(`${name} has ${problems.length} problem(s)`, {
      data: { problems },
      next: ["Fix the listed fields and run webmia validate."],
    });
  }
  return result.data;
}

export async function readSite(path) {
  try {
    return parseSite(await readFile(path, "utf8"), path);
  } catch (cause) {
    if (cause.code === "ENOENT") {
      throw badInput(`${path} does not exist`, { next: ["Run webmia init to create a site."] });
    }
    throw cause;
  }
}

export const loadSite = (directory) => readSite(join(directory, SITE_FILE));

/** What a person must still settle before the site is legally safe where it operates. */
export function legalWarnings({ legal: rules }) {
  if (rules.reviewed_by_professional) {
    return [];
  }
  const audience = rules.audience === "worldwide" ? "any country" : rules.audience.join(", ");
  return [
    `Legal texts have not been reviewed by a professional for ${rules.operator_country} (operator) and ${audience} (audience). WebmIA has no country rules yet, only a strict common baseline.`,
  ];
}
