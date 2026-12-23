/** Attack: tests/fuzz/pages.test.js */
import { oneLine } from "../verify/document.js";
import { countryRules, isInEea, otherAuthorities } from "./countries.js";

/** It takes no complaints, but it lists the authorities that do. */
const EDPB = "edpb.europa.eu";

const countriesOf = ({ operator_country: operator, audience }) => [
  ...new Set([operator, ...(audience === "worldwide" ? [] : audience)]),
];

/** What applies to this site, country by country, and the countries nobody has looked up yet. */
export function legalPlan({ legal }) {
  const known = [];
  const unknown = [];
  for (const country of countriesOf(legal)) {
    const rules = countryRules(country);
    if (rules) {
      known.push({ country, ...rules });
    } else {
      unknown.push(country);
    }
  }
  return { countries: known, unknown, worldwide: legal.audience === "worldwide" };
}

/** What a person must still settle before the site is legally safe where it operates. */
export function legalWarnings(site) {
  const { reviewed_by_professional: isReviewed, operator_country: operator, audience } = site.legal;
  if (isReviewed) return [];
  const { unknown, worldwide } = legalPlan(site);
  const people = worldwide ? "any country" : audience.join(", ");
  return [
    ...(site.content === "example"
      ? []
      : [
          `Legal texts have not been reviewed by a professional for ${operator} (operator) and ${people} (audience).`,
        ]),
    ...(unknown.length > 0
      ? [`WebmIA has no rules for ${unknown.join(", ")}: look them up as the privacy-legal skill says.`]
      : []),
  ];
}

/** The same letters whatever the typography: curly apostrophes, soft hyphens and fixed spaces. */
const plain = (text) => oneLine(text.normalize("NFC").replaceAll("’", "'").replaceAll("\u00ad", ""));

/** Initials count only as a whole word, or "ICO" would be found in "médico". */
function mentions(text, name) {
  return /^[A-Z]+$/.test(name)
    ? new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, "u").test(text)
    : text.toLowerCase().includes(plain(name).toLowerCase());
}

const countryNames = (country, language) =>
  [language, "en"].map((locale) => new Intl.DisplayNames([locale], { type: "region" }).of(country));

/** Several countries share a name for their authority: then the page must also name the country. */
function namesAuthority(text, { country, names }, language) {
  const found = names.filter((name) => mentions(text, name));
  const isShared = (name) => otherAuthorities(country).some((other) => mentions(other, name));
  return (
    found.some((name) => !isShared(name)) ||
    (found.length > 0 && countryNames(country, language).some((name) => mentions(text, name)))
  );
}

/** Where to complain: one authority for the whole European Economic Area, and one for each other country. */
function authoritiesToName(site) {
  const { countries } = legalPlan(site);
  const { operator_country: operator } = site.legal;
  const european = countries.filter(({ country }) => isInEea(country));
  const choices = isInEea(operator) ? european.filter(({ country }) => country === operator) : european;
  const others = countries.filter(({ country, names }) => !isInEea(country) && names.length > 0);
  return [...(choices.length > 0 ? [choices] : []), ...others.map((country) => [country])];
}

/** Both legal pages say what a machine can recognise: who answers for the site and where to complain. */
export function legalPageProblems({ site, pages, preview }) {
  const problem = (rule, page, detail) => ({ rule, level: preview ? "warning" : "error", page, detail });
  const { privacy_page: privacy, notice_page: notice } = site.legal;
  const { owner } = site.site;
  const mainOf = (path) => pages.get(path)?.byName("main")[0]?.text ?? "";
  const anonymous = [privacy, notice]
    .filter(
      (path) =>
        pages.has(path) && ![owner.name, owner.email].every((data) => mainOf(path).includes(oneLine(data))),
    )
    .map((path) => problem("legal-operator", path, "does not give the name and email of site.owner"));
  if (!pages.has(privacy)) {
    return anonymous;
  }
  const text = plain(mainOf(privacy));
  const links = pages
    .get(privacy)
    .byName("a")
    .map(({ attrs }) => URL.parse(attrs.href ?? "")?.hostname ?? "");
  const isLinked = ({ country, sites }) =>
    [...sites, ...(isInEea(country) && !isInEea(site.legal.operator_country) ? [EDPB] : [])].some((host) =>
      links.some((link) => link === host || link.endsWith(`.${host}`)),
    );
  return [
    ...anonymous,
    ...authoritiesToName(site)
      .filter(
        (choices) =>
          !choices.some((choice) => isLinked(choice) || namesAuthority(text, choice, site.site.language)),
      )
      .map((choices) => {
        const wanted = choices.map(({ country, names }) => `${names[0]} (${country})`).join(" or ");
        return problem("legal-authority", privacy, `does not say where to complain: name ${wanted}`);
      }),
  ];
}

/** The command: what each country of site.yaml asks for, before the legal pages are written. */
export function legalReport(site) {
  const { countries, unknown, worldwide } = legalPlan(site);
  return {
    summary: `Rules for ${countries.length} country(ies)${unknown.length > 0 ? `, none for ${unknown.join(", ")}` : ""}`,
    data: { countries, unknown, worldwide },
    warnings: legalWarnings(site),
    next: ["Write both legal pages as the privacy-legal skill says", "webmia verify"],
  };
}
