import { z } from "zod";
import { isSafeRelativePath } from "../paths.js";

export const RELEASE_ID = /^\d{8}T\d{9}Z-[0-9a-f]{8}$/;

// The server may have been tampered with, so its records are checked like any outside input.
const path = z.string().max(1_000).refine(isSafeRelativePath, "is not a safe relative path");
const release = z.string().regex(RELEASE_ID);

export const manifestSchema = z.strictObject({
  version: z.literal(1),
  release,
  complete: z.boolean(),
  files: z.record(path, z.string().regex(/^[0-9a-f]{64}$/)),
});

export const backupSchema = z.strictObject({
  version: z.literal(1),
  release,
  created: z.array(path),
  saved: z.array(path),
  previous: manifestSchema.nullable(),
});

export function releaseId(hash, now = new Date()) {
  const time = now.toISOString().replace(/[-:.]/g, "");
  return `${time}-${hash.slice(0, 8)}`;
}

/**
 * Decides what an upload does. `remote` maps each path that exists on the server to `{ type, size }`,
 * with "-" for regular files. Files that WebmIA did not upload are conflicts unless `adopt` is set.
 */
export function planUpload({ files, manifest, remote, adopt = false }) {
  const owned = manifest?.files ?? {};
  const local = new Set(files.map((file) => file.path));
  const plan = { create: [], replace: [], remove: [], unchanged: [], conflicts: [], blocked: [] };
  for (const file of files) {
    const existing = remote.get(file.path);
    const isOwned = Object.hasOwn(owned, file.path);
    if (!existing) {
      plan.create.push(file.path);
    } else if (existing.type !== "-") {
      plan.blocked.push(file.path);
    } else if (!isOwned && !adopt) {
      plan.conflicts.push(file.path);
    } else if (isOwned && owned[file.path] === file.sha256 && existing.size === file.size) {
      plan.unchanged.push(file.path);
    } else {
      plan.replace.push(file.path);
    }
  }
  plan.remove = Object.keys(owned).filter((name) => !local.has(name) && remote.get(name)?.type === "-");
  return plan;
}

// Pages go last, so a visitor never gets a page whose styles are not there yet.
const rank = (name) => (name.endsWith(".html") ? 1 : 0) + (name === ".htaccess" ? 2 : 0);

export const uploadOrder = (paths) =>
  [...paths].sort((left, right) => rank(left) - rank(right) || (left < right ? -1 : 1));
