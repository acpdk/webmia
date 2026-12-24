/** Attack: tests/fuzz/pages.test.js */
import { parse } from "parse5";
import { WebmiaError } from "../envelope.js";

/** Browsers stop nesting at about this depth, so a deeper page would not look as written. */
const MAX_DEPTH = 512;
/** What they hold is not text of the page. */
const SILENT = ["script", "style", "template"];

/** As a browser shows it: one space where the source has several, or one that does not break. */
export const oneLine = (text) => text.replace(/\s+/g, " ").trim();

/** A read-only view of one built page, with the lookups the rules need. */
export function readDocument(html) {
  const elements = [];
  collect(parse(html, { scriptingEnabled: false }), elements);
  const byName = (name) => elements.filter((element) => element.name === name);
  /** Networks that share pages write the name of their data in property. */
  const meta = (name) =>
    byName("meta").find(({ attrs }) => attrs.name === name || attrs.property === name)?.attrs.content;
  const link = (rel) => byName("link").find((element) => element.attrs.rel === rel)?.attrs.href;
  return {
    elements,
    byName,
    meta,
    link,
    ids: new Set(elements.map((element) => element.attrs.id).filter(Boolean)),
    noindex: /\bnoindex\b/i.test(meta("robots") ?? ""),
  };
}

/** Lists the elements in the order of the page and returns the text of `node`. */
function collect(node, elements, ancestors = []) {
  if (node.nodeName === "#text") return node.value;
  if (ancestors.length > MAX_DEPTH) {
    throw new WebmiaError(`A page has more than ${MAX_DEPTH} elements inside each other`);
  }
  const element = node.tagName && {
    name: node.tagName,
    attrs: Object.fromEntries(node.attrs.map((attribute) => [attribute.name, attribute.value])),
    ancestors,
    node,
  };
  if (element) elements.push(element);
  const inner = element ? [...ancestors, element] : ancestors;
  const texts = (node.content ?? node).childNodes?.map((child) => collect(child, elements, inner)) ?? [];
  const text = SILENT.includes(node.tagName) ? "" : texts.join("");
  if (element) element.text = oneLine(text);
  return text;
}

/** The words assistive technology can announce for an element, roughly. */
export function accessibleName(element, document) {
  const labelled = (element.attrs["aria-labelledby"] ?? "").split(/\s+/).filter(Boolean);
  const fromIds = document.elements
    .filter((candidate) => labelled.includes(candidate.attrs.id))
    .map((candidate) => candidate.text);
  const images = document
    .byName("img")
    .filter((image) => image.ancestors.includes(element))
    .map((image) => image.attrs.alt ?? "");
  const titles = document
    .byName("title")
    .filter((title) => title.ancestors.includes(element))
    .map((title) => title.text);
  return [element.attrs["aria-label"] ?? "", ...fromIds, element.text, ...images, ...titles].join(" ").trim();
}

/** Letters without case, accents or spaces: how two texts are compared. In capitals, as ß has two there. */
export const folded = (text) =>
  text
    .normalize("NFD")
    .replace(/[\p{M}\s\u00ad\u200b]/gu, "")
    .toUpperCase();

/** Whether a text says `phrase`, in any order and with other endings: "lawyers" for "lawyer". */
export function says(text, phrase) {
  const ROOT = 5;
  const SHORT = 4;
  const words = phrase.split(/[^\p{L}\p{M}\p{Nd}]+/u).map(folded);
  const roots = words.filter((word) => word.length >= SHORT).map((word) => word.slice(0, ROOT));
  const where = folded(text);
  return roots.length > 0 ? roots.every((root) => where.includes(root)) : where.includes(folded(phrase));
}
