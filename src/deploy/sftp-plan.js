/** Attack: tests/fuzz/sftp-plan.test.js */
import { z } from "zod";
import { isSafeRelativePath } from "../paths.js";

export const RELEASE_ID = /^\d{8}T\d{9}Z-[0-9a-f]{8}$/;

/** The server may have been tampered with, so its records are checked like any outside input. */
const path = z.string().max(1_000).refine(isSafeRelativePath, "is not a safe relative path");
const release = z.string().regex(RELEASE_ID);
const hash = z.string().regex(/^[0-9a-f]{64}$/);

export const manifestSchema = z.strictObject({
  version: z.literal(1),
  release,
  /** The public folder this record is about: another site may keep its records in the same place. */
  root: z.string().max(1_000),
  complete: z.boolean(),
  files: z.record(path, hash),
});

export const backupSchema = z.strictObject({
  version: z.literal(1),
  release,
  created: z.array(path),
  saved: z.record(path, hash),
  /** Holds something WebmIA did not write, so it is never deleted. */
  keep: z.boolean(),
  previous: manifestSchema.nullable(),
});

export function releaseId(hash, now = new Date()) {
  const time = now.toISOString().replace(/[-:.]/g, "");
  return `${time}-${hash.slice(0, 8)}`;
}

/**
 * Decides what an upload does. `remote` maps each path that exists on the server to its `sha256`, or
 * to `{ blocked: true }` when it is not a regular file or sits below a link or a file.
 * Files that WebmIA did not upload are conflicts unless `adopt` is set.
 */
export function planUpload({ files, manifest, remote, adopt = false }) {
  const owned = manifest?.files ?? {};
  const local = new Set(files.map((file) => file.path));
  const plan = {
    create: [],
    replace: [],
    remove: [],
    unchanged: [],
    conflicts: [],
    blocked: [],
    foreign: [],
  };
  const isForeign = (name) => !Object.hasOwn(owned, name) || owned[name] !== remote.get(name).sha256;
  for (const file of files) {
    const existing = remote.get(file.path);
    if (!existing) {
      plan.create.push(file.path);
    } else if (existing.blocked) {
      plan.blocked.push(file.path);
    } else if (!Object.hasOwn(owned, file.path) && !adopt) {
      plan.conflicts.push(file.path);
    } else if (existing.sha256 === file.sha256 && Object.hasOwn(owned, file.path)) {
      plan.unchanged.push(file.path);
    } else {
      plan.replace.push(file.path);
    }
  }
  for (const name of Object.keys(owned).filter(
    (candidate) => !local.has(candidate) && remote.has(candidate),
  )) {
    plan[remote.get(name).blocked ? "blocked" : "remove"].push(name);
  }
  plan.foreign = [...plan.replace, ...plan.remove].filter(isForeign);
  return plan;
}

/** The files a rollback would touch whose content is neither the new version nor the old one. */
export const editedByHand = ({ manifest, backup, remote }) =>
  [...backup.created, ...Object.keys(backup.saved)].filter((name) => {
    const current = remote.get(name)?.sha256;
    return current && current !== manifest.files[name] && current !== backup.saved[name];
  });

/** Pages go last, so a visitor never gets a page whose styles are not there yet. */
const rank = (name) => (name.endsWith(".html") ? 1 : 0) + (name === ".htaccess" ? 2 : 0);

export const uploadOrder = (paths) =>
  [...paths].sort((left, right) => rank(left) - rank(right) || (left < right ? -1 : 1));
