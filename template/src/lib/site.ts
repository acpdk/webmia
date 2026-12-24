import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

export interface Page {
  path: string;
  title: string;
  menu?: string;
  description: string;
  index?: boolean;
}

export interface Business {
  trade: string;
  type: string | string[];
  address?: { street: string; locality: string; region?: string; postal_code?: string; country: string };
  serves?: string[];
  hours?: { days: string[]; opens: string; closes: string }[];
  profiles?: string[];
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
  business?: Business;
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

export const absolute = (path: string) => new URL(path, site.site.url).href;

const script = new Intl.Locale(site.site.language).maximize().script ?? "";

export const direction = /^(Adlm|Arab|Hebr|Nkoo|Rohg|Syrc|Thaa)$/.test(script) ? "rtl" : "ltr";

// Only these scripts keep their shape when large letters come closer together.
export const acceptsTightLetters = /^(Latn|Cyrl|Grek)$/.test(script);
