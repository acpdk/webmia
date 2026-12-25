import { fileURLToPath } from "node:url";
import { attacks, failOpen, plainComments, silentErrors } from "./checks/code.js";
import { brokenLinks, guarantees, limits } from "./checks/documents.js";
import { repositoryFiles } from "./checks/files.js";
import { installScripts, shrinkwraps, unusedPackages, versions } from "./checks/packages.js";
import { skills } from "./checks/skills.js";
import { conflictMarkers, hiddenCharacters, longFiles } from "./checks/text.js";
import { workflows } from "./checks/workflows.js";

const CHECKS = [
  hiddenCharacters,
  conflictMarkers,
  longFiles,
  plainComments,
  silentErrors,
  failOpen,
  attacks,
  brokenLinks,
  guarantees,
  limits,
  skills,
  workflows,
  shrinkwraps,
  installScripts,
  unusedPackages,
  versions,
];

const files = repositoryFiles(fileURLToPath(new URL("..", import.meta.url)));
const problems = CHECKS.flatMap((check) => check(files));
process.stdout.write(problems.map((problem) => `${problem}\n`).join("") || "The repository is consistent.\n");
process.exitCode = problems.length > 0 ? 1 : 0;
