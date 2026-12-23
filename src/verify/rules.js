/** Attack: tests/fuzz/pages.test.js */
import { accessibleName } from "./document.js";

const RESOURCE_RELS =
  /^(?:stylesheet|preload|modulepreload|icon|apple-touch-icon|manifest|preconnect|dns-prefetch|prefetch)$/;
const EMBEDS = ["iframe", "object", "embed", "frame"];
const PLACEHOLDER = /\[\[PENDING|lorem ipsum/i;
const UNLABELLED_INPUTS = new Set(["hidden", "submit", "button", "reset", "image"]);

const error = (rule, detail) => ({ rule, level: "error", detail });

function headProblems(document) {
  const problems = [];
  const titles = document.byName("title").filter((title) => title.ancestors.at(-1)?.name === "head");
  if (!document.byName("html")[0]?.attrs.lang) {
    problems.push(error("html-lang", "<html> has no lang"));
  }
  if (titles.length !== 1 || titles[0].text === "") {
    problems.push(error("title", "needs exactly one <title> with text"));
  }
  if (!document.meta("description")?.trim()) {
    problems.push(error("description", "has no meta description"));
  }
  if (!document.meta("viewport")) {
    problems.push(error("viewport", "has no viewport meta"));
  }
  return problems;
}

function headingProblems(document) {
  const problems = [];
  const levels = document.elements
    .filter((element) => /^h[1-6]$/.test(element.name))
    .map((element) => Number(element.name[1]));
  if (levels.filter((level) => level === 1).length !== 1) {
    problems.push(error("one-h1", "needs exactly one <h1>"));
  }
  levels.forEach((level, index) => {
    if (index > 0 && level > levels[index - 1] + 1) {
      problems.push(error("heading-order", `jumps from h${levels[index - 1]} to h${level}`));
    }
  });
  return problems;
}

function imageProblems(document) {
  return document.byName("img").flatMap((image) => {
    const name = image.attrs.src ?? "without src";
    return [
      ...(image.attrs.alt === undefined ? [error("img-alt", `image ${name} has no alt`)] : []),
      ...(image.attrs.width && image.attrs.height
        ? []
        : [error("img-size", `image ${name} has no width and height`)]),
    ];
  });
}

function controlProblems(document) {
  const labels = document.byName("label");
  const fields = document.elements.filter(
    (element) =>
      ["select", "textarea"].includes(element.name) ||
      (element.name === "input" && !UNLABELLED_INPUTS.has(element.attrs.type)),
  );
  const isLabelled = (field) =>
    accessibleName({ ...field, text: "" }, document) !== "" ||
    labels.some(
      (label) =>
        label.text !== "" &&
        (field.ancestors.includes(label) || (field.attrs.id && label.attrs.for === field.attrs.id)),
    );
  const actions = document.elements.filter(
    (element) => element.name === "button" || (element.name === "a" && element.attrs.href !== undefined),
  );
  return [
    ...fields
      .filter((field) => !isLabelled(field))
      .map((field) => error("label", `<${field.name}> ${field.attrs.name ?? ""} has no label`)),
    ...actions
      .filter((action) => accessibleName(action, document) === "")
      .map((action) => error("empty-control", `<${action.name}> ${action.attrs.href ?? ""} has no text`)),
  ];
}

/** As browsers read it: an address may hold commas, but not start or end with one. */
const srcsetUrls = (srcset = "") =>
  [...srcset.matchAll(/([^\s,](?:\S*[^\s,])?)(?:\s[^,]*)?(?:,|$)/g)].map(([, url]) => url);

/** Every address the browser loads by itself, without a click. */
export function resourceUrls(document) {
  return document.elements.flatMap(({ name, attrs }) => {
    const urls = [attrs.src, attrs.poster, ...srcsetUrls(attrs.srcset), ...srcsetUrls(attrs.imagesrcset)];
    const rels = (attrs.rel ?? "").toLowerCase().split(/\s+/);
    if (name === "link" && rels.some((rel) => RESOURCE_RELS.test(rel))) {
      urls.push(attrs.href);
    }
    if (name === "use" || name === "image") {
      urls.push(attrs.href, attrs["xlink:href"]);
    }
    return urls.filter(Boolean);
  });
}

/** Data, which never runs. */
const DATA_SCRIPTS = ["application/ld+json", "application/json"];

function safetyProblems(document) {
  const problems = [];
  for (const { name, attrs } of document.elements) {
    if (name === "script" && !attrs.src && !DATA_SCRIPTS.includes(attrs.type)) {
      problems.push(error("inline-code", "inline <script> is blocked by the security policy"));
    }
    if (name === "style" || attrs.style !== undefined) {
      problems.push(error("inline-code", `inline style on <${name}> is blocked by the security policy`));
    }
    if (EMBEDS.includes(name)) {
      problems.push(error("embed", `<${name}> is not allowed`));
    }
    if (name === "meta" && attrs["http-equiv"]?.toLowerCase() === "refresh") {
      problems.push(error("meta-refresh", "meta refresh moves people without asking"));
    }
    for (const [attribute, value] of Object.entries(attrs)) {
      if (attribute.startsWith("on")) {
        problems.push(error("inline-code", `${attribute} on <${name}> is blocked by the security policy`));
      }
      if (/^\s*javascript:/i.test(value)) {
        problems.push(error("inline-code", `javascript: address on <${name}>`));
      }
    }
  }
  return problems;
}

function thirdPartyProblems(document, { origin }) {
  return resourceUrls(document)
    .filter((url) => !url.startsWith("data:") && URL.parse(url, origin)?.origin !== origin)
    .map((url) => error("third-party", `loads ${url} from another server`));
}

function placeholderProblems(document, { preview }) {
  const attributes = document.elements.flatMap((element) => Object.values(element.attrs));
  const texts = document.elements
    .filter((element) => ["body", "title"].includes(element.name))
    .map((e) => e.text);
  const count = [...texts, ...attributes].reduce(
    (total, text) => total + (text.match(new RegExp(PLACEHOLDER, "gi")) ?? []).length,
    0,
  );
  return count === 0
    ? []
    : [
        {
          rule: "placeholder",
          level: preview ? "warning" : "error",
          detail: `${count} text(s) still to be written`,
        },
      ];
}

const RULES = [
  headProblems,
  headingProblems,
  imageProblems,
  controlProblems,
  safetyProblems,
  thirdPartyProblems,
  placeholderProblems,
];

/** Checks one page on its own. `context.preview` softens unfinished text to a warning. */
export const pageProblems = (document, context) => RULES.flatMap((rule) => rule(document, context));
