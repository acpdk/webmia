/** Attack: tests/fuzz/pages.test.js */
import { oneLine } from "./document.js";

/** Thousands may be apart, as in 40 003. Digits joined to a letter, as in B2B or CO2, are part of a name. */
const NUMBER =
  /(?<![\p{L}\p{Nd}.,:٫٬]|\p{Nd}[.,:٫٬])(?:\p{Nd}{1,3}(?: \p{Nd}{3})+|\p{Nd}+)(?:[.,:٫٬]\p{Nd}+)*(?!\p{Nd})/gu;
const SPOKEN_ATTRIBUTES = ["alt", "aria-label", "title", "placeholder", "label"];
const BUTTON_TYPES = ["submit", "button", "reset"];
const SHARED_METAS = ["description", "og:title", "og:description", "twitter:title", "twitter:description"];
const EXCERPT = 80;
/** The number of a step or a section, such as "2. Turn it", states nothing. */
const ORDINAL = /^(?:1?\p{Nd}|20)[.)]\s/u;
const NUMBERED = ["h1", "h2", "h3", "h4", "h5", "h6", "li", "dt", "summary"];

/** The marks of a drawn scale or clock, such as 250 or 12, claim nothing. */
const isScaleMark = (element, text) =>
  /^[\p{Nd}.,\s]+$/u.test(text) &&
  [element, ...element.ancestors].some(
    ({ name, attrs }) => name === "svg" && attrs["aria-hidden"] === "true",
  );

const numbersIn = (text) => text.match(NUMBER) ?? [];

/** Each text a visitor can read or hear, piece by piece, so that two table cells never form one number. */
function textsOf(document) {
  const written = document.elements
    .filter(({ name }) => name !== "script" && name !== "style")
    .flatMap((element) => {
      const { name, node, attrs } = element;
      return [
        ...[...(node.content ?? node).childNodes]
          .filter((child) => child.nodeName === "#text")
          .map((child) => child.value.replace(/\s+/g, " ").trim())
          .filter((text) => !isScaleMark(element, text))
          .map((text) => (NUMBERED.includes(name) ? text.replace(ORDINAL, "") : text)),
        ...SPOKEN_ATTRIBUTES.map((attribute) => attrs[attribute] ?? ""),
        BUTTON_TYPES.includes(attrs.type) ? (attrs.value ?? "") : "",
      ];
    });
  return [...written, ...SHARED_METAS.map((name) => document.meta(name) ?? "")];
}

/** Every number on the site must be one the user confirmed, because invented ones look just as real. */
export function factProblems({ site, pages, preview }) {
  const { title, url, owner } = site.site;
  const confirmed = new Set(
    [title, url, ...Object.values(owner), ...site.facts].map(oneLine).flatMap(numbersIn),
  );
  return [...pages].flatMap(([page, document]) => {
    const unconfirmed = new Map();
    for (const text of textsOf(document)) {
      for (const number of numbersIn(text).filter((found) => !confirmed.has(found))) {
        unconfirmed.set(number, unconfirmed.get(number) ?? text.slice(0, EXCERPT));
      }
    }
    return [...unconfirmed].map(([number, text]) => ({
      rule: "unconfirmed-number",
      level: preview ? "warning" : "error",
      page,
      detail: `shows ${number}, which no entry of facts in site.yaml has: "${text}"`,
    }));
  });
}
