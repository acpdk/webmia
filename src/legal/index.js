import { countryRules, isInEea } from "./countries.js";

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

/** Initials count only as a whole word, or "ICO" would be found in "médico". */
function mentions(text, name) {
  return /^[A-Z]+$/.test(name)
    ? new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, "u").test(text)
    : text.toLowerCase().includes(name.toLowerCase());
}

/** The authorities that the privacy page must name. One is enough for the whole European Economic Area. */
function authoritiesToName(site) {
  const { countries } = legalPlan(site);
  const { operator_country: operator } = site.legal;
  const european = countries.filter(({ country }) => isInEea(country));
  const others = countries.filter(({ country, names }) => !isInEea(country) && names.length > 0);
  const area = isInEea(operator)
    ? european.filter(({ country }) => country === operator)
    : european.length > 0
      ? [
          {
            country: "EEA",
            names: ["European Data Protection Board", ...european.flatMap(({ names }) => names)],
            sites: [EDPB, ...european.map((entry) => entry.site)],
          },
        ]
      : [];
  return [...area, ...others].map((entry) => ({ sites: [entry.site].filter(Boolean), ...entry }));
}

/** Both legal pages say what a machine can recognise: who answers for the site and where to complain. */
export function legalPageProblems({ site, pages, preview }) {
  const problem = (rule, page, detail) => ({ rule, level: preview ? "warning" : "error", page, detail });
  const { privacy_page: privacy, notice_page: notice } = site.legal;
  const { owner } = site.site;
  const mainOf = (path) => pages.get(path)?.byName("main")[0]?.text ?? "";
  const anonymous = [privacy, notice]
    .filter(
      (path) => pages.has(path) && ![owner.name, owner.email].every((data) => mainOf(path).includes(data)),
    )
    .map((path) => problem("legal-operator", path, "does not give the name and email of site.owner"));
  if (!pages.has(privacy)) {
    return anonymous;
  }
  const text = mainOf(privacy);
  const links = pages
    .get(privacy)
    .byName("a")
    .map(({ attrs }) => URL.parse(attrs.href ?? "")?.hostname ?? "");
  const isNamed = ({ names, sites }) =>
    names.some((name) => mentions(text, name)) ||
    sites.some((host) => links.some((link) => link === host || link.endsWith(`.${host}`)));
  return [
    ...anonymous,
    ...authoritiesToName(site)
      .filter((authority) => !isNamed(authority))
      .map(({ country, names }) =>
        problem("legal-authority", privacy, `does not name where to complain in ${country}: ${names[0]}`),
      ),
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
