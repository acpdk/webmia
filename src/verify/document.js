import { parse } from "parse5";

/** As a browser shows it: one space where the source has several, or one that does not break. */
export const oneLine = (text) => text.replace(/\s+/g, " ").trim();

/** A read-only view of one built page, with the lookups the rules need. */
export function readDocument(html) {
  const elements = [];
  collect(parse(html, { scriptingEnabled: false }), elements);
  const byName = (name) => elements.filter((element) => element.name === name);
  // Networks that share pages write the name of their data in property.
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

function collect(node, elements, ancestors = []) {
  if (node.tagName) {
    const element = {
      name: node.tagName,
      attrs: Object.fromEntries(node.attrs.map((attribute) => [attribute.name, attribute.value])),
      text: oneLine(textOf(node)),
      ancestors,
      node,
    };
    elements.push(element);
    ancestors = [...ancestors, element];
  }
  for (const child of node.content?.childNodes ?? node.childNodes ?? []) {
    collect(child, elements, ancestors);
  }
}

function textOf(node) {
  if (node.nodeName === "#text") return node.value;
  if (node.tagName === "script" || node.tagName === "style") return "";
  return (node.childNodes ?? []).map(textOf).join("");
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
