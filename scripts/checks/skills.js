import { parse } from "yaml";

const MAX_SKILL_LINES = 500;
const DESCRIPTION = { min: 300, max: 700 };
const SECTIONS = ["When to use", "Inputs", "Decision points", "Workflow", "Review gate", "Gotchas"];

export function skillProblems(name, source) {
  const [, header, body] = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [];
  if (!header) {
    return ["has no frontmatter"];
  }
  const data = parse(header);
  const size = String(data.description ?? "").trim().length;
  return [
    ...(Object.keys(data).sort().join() === "description,name"
      ? []
      : ["frontmatter needs only name and description"]),
    ...(data.name === name ? [] : ["name is not the folder's name"]),
    ...(size >= DESCRIPTION.min && size <= DESCRIPTION.max ? [] : [`description has ${size} characters`]),
    ...(/Not for /.test(data.description) ? [] : ["description does not say what it is not for"]),
    ...(source.split("\n").length <= MAX_SKILL_LINES ? [] : [`has more than ${MAX_SKILL_LINES} lines`]),
    ...SECTIONS.filter((section) => !body.includes(`\n## ${section}\n`)).map(
      (section) => `has no "${section}"`,
    ),
  ];
}

/** Every skill is complete and in the list that installs them. */
export function skills(files) {
  const names = [...new Set([...files.keys()].map((path) => path.match(/^skills\/([^/]+)\//)?.[1]))].filter(
    Boolean,
  );
  const plugin = JSON.parse(files.get(".claude-plugin/marketplace.json")).plugins[0];
  const listed = plugin.skills.map((path) => path.split("/").at(-1));
  return [
    ...names.filter((name) => !listed.includes(name)).map((name) => `${name}: not in marketplace.json`),
    ...listed.filter((name) => !names.includes(name)).map((name) => `${name}: listed, but has no folder`),
    ...names.flatMap((name) =>
      skillProblems(name, files.get(`skills/${name}/SKILL.md`) ?? "").map(
        (problem) => `skills/${name}: ${problem}`,
      ),
    ),
  ];
}
