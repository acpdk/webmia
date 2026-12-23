import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

export interface Page {
  path: string;
  title: string;
  description: string;
  index?: boolean;
}

export interface Site {
  content?: "real" | "example";
  site: {
    title: string;
    description: string;
    url: string;
    language: string;
    owner: { name: string; email: string; phone?: string };
  };
  strategy: { primary_action: { label: string; href: string } };
  pages: Page[];
  legal: { operator_country: string; privacy_page: string; notice_page: string };
}

// webmia validates this file before every build.
export const site: Site = parse(readFileSync(join(process.cwd(), "site.yaml"), "utf8"));

export const isExample = site.content === "example";

// 1200 by 630 px. What people see when they share a link to this site.
export const shareImage = existsSync(join(process.cwd(), "public", "share.jpg")) ? "/share.jpg" : undefined;

export const isPreview = process.env.WEBMIA_PREVIEW === "1";

export function pageAt(path: string): Page {
  const page = site.pages.find((candidate) => candidate.path === path);
  if (page === undefined) {
    throw new Error(`${path} is not in site.yaml`);
  }
  return page;
}

export const isLegal = (page: Page) => [site.legal.privacy_page, site.legal.notice_page].includes(page.path);

export const absolute = (path: string) => new URL(path, site.site.url).href;

export const direction = new Intl.Locale(site.site.language).maximize().script?.match(/^(Adlm|Arab|Hebr|Nkoo|Rohg|Syrc|Thaa)$/)
  ? "rtl"
  : "ltr";
