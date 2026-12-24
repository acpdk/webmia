/** Attack: tests/fuzz/pages.test.js */
import { DISCIPLINES, placeOf } from "../business.js";
import { accessibleName, folded, says } from "./document.js";

const JSON_LD = "application/ld+json";
const ERROR_PAGE = "/404.html";

const problem = (level) => (rule, page, detail) => ({ rule, level, page, detail });
const error = problem("error");
const warning = problem("warning");

const textOf = (document, name) => document.byName(name)[0]?.text ?? "";
const listOf = (value) => (Array.isArray(value) ? value : [value]);

/** The data for search engines in a page: every object of every script, however deep. */
function structuredData(document) {
  const objects = [];
  const broken = [];
  const walk = (value) => {
    if (value === null || typeof value !== "object") return;
    if (!Array.isArray(value)) objects.push(value);
    Object.values(value).forEach(walk);
  };
  for (const { attrs, node } of document.byName("script").filter(({ attrs }) => attrs.type === JSON_LD)) {
    try {
      walk(JSON.parse(node.childNodes.map(({ value }) => value).join("")));
    } catch (cause) {
      broken.push(`${attrs.type} is not JSON: ${cause.message}`);
    }
  }
  return { objects, broken };
}

/** Opinions about oneself have no place there: Google ignores them, and they cannot be checked. */
const OPINIONS = ["aggregateRating", "review", "reviews", "ratingValue"];

function dataProblems({ site, pages }) {
  const problems = [...pages].flatMap(([address, document]) => {
    const { objects, broken } = structuredData(document);
    const opinions = OPINIONS.filter((name) => objects.some((object) => Object.hasOwn(object, name)));
    return [
      ...broken.map((detail) => error("structured-data", address, detail)),
      ...opinions.map((name) =>
        error("structured-data", address, `gives search engines a ${name} of the business itself`),
      ),
    ];
  });
  const home = pages.get("/");
  if (!site.business) {
    return [
      ...problems,
      warning(
        "business-data",
        "/",
        "site.yaml has no business block: search engines are not told what it is or where",
      ),
    ];
  }
  const told = home ? structuredData(home).objects.flatMap((object) => listOf(object["@type"])) : [];
  const missing = site.business.type.filter((type) => !told.includes(type));
  return missing.length === 0
    ? problems
    : [
        ...problems,
        error("structured-data", "/", `does not tell search engines that this is a ${missing.join(", ")}`),
      ];
}

/** As people write it: 17:30, 17.30, 17h30 or 5:30; 8:00, 8 am or 8 Uhr. */
function showsTime(text, time) {
  const [hour, minutes] = time.split(":").map(Number);
  const hours = [...new Set([hour, hour % 12 || 12])].join("|");
  const rest = minutes === 0 ? "(?:\\s?[:.h]\\s?00)?" : `\\s?[:.h]\\s?${String(minutes).padStart(2, "0")}`;
  return new RegExp(`(?<![\\d:.])0?(?:${hours})${rest}(?!\\d|[:.]\\d)`, "i").test(text);
}

/** What search engines are told must be on a page too: people must be able to see it. */
function unseenProblems({ site, pages }) {
  const { address, hours = [], profiles = [] } = site.business ?? {};
  const documents = [...pages.values()];
  const texts = documents.map((document) => textOf(document, "body"));
  const isSaid = (phrase) => texts.some((text) => folded(text).includes(folded(phrase)));
  const links = new Set(documents.flatMap((document) => document.byName("a").map(({ attrs }) => attrs.href)));
  const times = [...new Set(hours.flatMap(({ opens, closes }) => [opens, closes]))];
  const unseen = [
    ...[address?.street, address?.locality, address?.postal_code].filter((part) => part && !isSaid(part)),
    ...times.filter((time) => !texts.some((text) => showsTime(text, time))),
    ...profiles.filter((profile) => !links.has(profile)),
  ];
  return unseen.length === 0
    ? []
    : [warning("unseen-data", "/", `site.yaml has in business what no page shows: ${unseen.join(", ")}`)];
}

/** The title and the summary are what people read in a list of results, before the site. */
function resultProblems({ site, pages }) {
  const home = pages.get("/");
  if (!home || !site.business) return [];
  const title = textOf(home, "title");
  const summary = `${title} ${home.meta("description") ?? ""}`;
  const { trade } = site.business;
  const place = placeOf(site.business);
  return [
    ...(says(title, trade)
      ? []
      : [warning("result-words", "/", `its title does not say what it is: "${trade}"`)]),
    ...(!place || says(summary, place)
      ? []
      : [warning("result-words", "/", `neither its title nor its description says where: "${place}"`)]),
  ];
}

const pathOf = (href, origin) => {
  const url = URL.parse(href ?? "", origin);
  return url && `${url.protocol}${url.host}${url.pathname}`;
};

/** Who finishes a page needs somewhere to go from it, besides the menu that is on all of them. */
function wayOnProblems({ site, pages }) {
  const { legal, strategy } = site;
  const origin = site.site.url;
  const apart = [ERROR_PAGE, legal.privacy_page, legal.notice_page];
  const action = pathOf(strategy.primary_action.href, origin);
  const goesOn = (address, { attrs }) => {
    const target = pathOf(attrs.href, origin);
    if (!target || target === pathOf(address, origin)) return false;
    return target === action || (target.startsWith(pathOf("/", origin)) && !apart.includes(attrs.href));
  };
  return [...pages]
    .filter(([address]) => !apart.includes(address) && pathOf(address, origin) !== action)
    .filter(([address, document]) => {
      const links = document
        .byName("a")
        .filter(({ ancestors }) => ancestors.some(({ name }) => name === "main"));
      return !links.some((link) => goesOn(address, link));
    })
    .map(([address]) =>
      warning("no-way-on", address, "its content links neither to the main action nor to another page"),
    );
}

/** Every page is somebody's first page, so each one says whose site it is and leads home. */
function brandProblems({ site, pages }) {
  const name = folded(site.site.title);
  const home = pathOf("/", site.site.url);
  const isMark = (document) => (link) =>
    pathOf(link.attrs.href, site.site.url) === home && folded(accessibleName(link, document)).includes(name);
  return [...pages]
    .filter(([, document]) => !document.byName("a").some(isMark(document)))
    .map(([address]) => warning("brand-mark", address, `has no link home with the name ${site.site.title}`));
}

/** A decision that no page shows was not taken: its words must be on the page it names. */
function decisionProblems({ site, pages }) {
  if (!site.decisions) {
    const names = Object.keys(DISCIPLINES).join(", ");
    return [warning("decisions", "/", `site.yaml has no decisions block, with one for each of: ${names}`)];
  }
  return Object.entries(site.decisions).flatMap(([name, { page, words }]) => {
    const document = pages.get(page);
    if (!words || !document) return [];
    const texts = [textOf(document, "title"), document.meta("description") ?? "", textOf(document, "body")];
    return texts.some((text) => folded(text).includes(folded(words)))
      ? []
      : [error("decisions", page, `does not show the words that prove its ${name} decision: "${words}"`)];
  });
}

/** Consent and extras are the visitor's to choose. */
function tickedProblems({ pages }) {
  return [...pages].flatMap(([address, document]) =>
    document
      .byName("input")
      .filter(({ attrs }) => attrs.type?.toLowerCase() === "checkbox" && attrs.checked !== undefined)
      .filter(({ ancestors }) =>
        ancestors.some(({ name, attrs }) => name === "form" && attrs.action !== undefined),
      )
      .map(({ attrs }) =>
        error("ticked-box", address, `a form comes with a box already ticked: ${attrs.name ?? "no name"}`),
      ),
  );
}

const RULES = [
  dataProblems,
  unseenProblems,
  resultProblems,
  wayOnProblems,
  brandProblems,
  decisionProblems,
  tickedProblems,
];

/** Whether people and search engines find the business, know it on every page and can go on from each one. */
export const findableProblems = (context) => RULES.flatMap((rule) => rule(context));
