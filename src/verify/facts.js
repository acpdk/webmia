const NUMBER = /\p{Nd}+(?:[.,:٫٬]\p{Nd}+)*/gu;
const SPOKEN_ATTRIBUTES = ["alt", "aria-label", "title", "placeholder"];
const EXCERPT = 80;
// The number of a step or a section, such as "2. Turn it", states nothing.
const ORDINAL = /^\p{Nd}{1,2}[.)]\s/u;

const numbersIn = (text) => text.replace(ORDINAL, "").match(NUMBER) ?? [];

/** Each text a visitor can read or hear, piece by piece, so that two table cells never form one number. */
function textsOf(document) {
  const written = document.elements
    .filter(({ name }) => name !== "script" && name !== "style")
    .flatMap(({ node, attrs }) => [
      ...[...(node.content ?? node).childNodes]
        .filter((child) => child.nodeName === "#text")
        .map((child) => child.value.replace(/\s+/g, " ").trim()),
      ...SPOKEN_ATTRIBUTES.map((name) => attrs[name] ?? ""),
    ]);
  return [...written, document.meta("description") ?? ""];
}

/** Every number on the site must be one the user confirmed, because invented ones look just as real. */
export function factProblems({ site, pages, preview }) {
  const { title, owner } = site.site;
  const confirmed = new Set([title, ...Object.values(owner), ...site.facts].flatMap(numbersIn));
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
