/** Attack: tests/sftp.test.js */
import { readFile } from "node:fs/promises";
import { join, posix } from "node:path";
import { sha256 } from "../dist.js";
import { badInput, WebmiaError } from "../envelope.js";
import { withRemote } from "./remote.js";
import {
  backupSchema,
  editedByHand,
  manifestSchema,
  planUpload,
  RELEASE_ID,
  releaseId,
  uploadOrder,
} from "./sftp-plan.js";

const MAX_RECORD_BYTES = 5_000_000;
const KEPT_BACKUPS = 5;
const UNDO = ["webmia deploy rollback (add --preview for the preview), then publish again"];

function locate(site, preview) {
  const { sftp: settings } = site.deploy;
  if (preview && !settings.preview_path) {
    throw badInput("site.yaml has no preview_path and preview_url for this host", {
      next: ["Create a subdomain with its own folder and add both to deploy.sftp."],
    });
  }
  const state = `${settings.state_path}/${preview ? "preview" : "production"}`;
  return {
    settings,
    root: preview ? settings.preview_path : settings.remote_path,
    url: preview ? settings.preview_url : site.site.url,
    state,
    manifest: `${state}/manifest.json`,
    backups: `${state}/backups`,
  };
}

async function readRecord(remote, recordPath, schema) {
  const path = await remote.survivor(recordPath);
  const entry = await remote.lstat(path);
  if (!entry) {
    return null;
  }
  const damaged = (cause) =>
    new WebmiaError(`${path} on the server is damaged; nothing was changed`, {
      cause,
      next: ["Check the folder by hand. Move the state folder away to start again with --adopt."],
    });
  if (!entry.isFile() || entry.size > MAX_RECORD_BYTES) {
    throw damaged();
  }
  const content = String(await remote.read(path));
  try {
    return schema.parse(JSON.parse(content));
  } catch (cause) {
    throw damaged(cause);
  }
}

const writeRecord = (remote, path, record) => remote.write(path, Buffer.from(JSON.stringify(record)));

async function readManifest(remote, place) {
  const manifest = await readRecord(remote, place.manifest, manifestSchema);
  if (manifest && manifest.root !== place.root) {
    throw new WebmiaError(
      `The records in ${place.state} are about ${manifest.root}, not ${place.root}; nothing was changed`,
      { next: ["Give this site, or this folder, a state_path of its own in site.yaml."] },
    );
  }
  return manifest;
}

/** Two people can publish at the same moment: only the one whose record stays may go on. */
async function assertStill(remote, place, release) {
  const manifest = await readManifest(remote, place);
  if (manifest?.release !== release) {
    throw new WebmiaError("Another publication of this site started at the same time", {
      next: ["Wait until it ends, look at the plan again and publish.", ...UNDO],
    });
  }
}

async function assertRoot(remote, root) {
  if (!(await remote.isFolder(root))) {
    throw badInput(`${root} is not a folder on the server`, {
      next: ["Create it in the hosting panel, or correct the path in site.yaml."],
    });
  }
}

const parentsOf = (path) => {
  const parent = posix.dirname(path);
  return parent === "." ? [] : [...parentsOf(parent), parent];
};

/** Hashes what is really on the server at each path. Nothing below a link is followed. */
async function inspect(remote, root, paths) {
  const types = new Map();
  const lookUp = async (path) => {
    if (!types.has(path)) {
      types.set(path, await remote.lstat(`${root}/${path}`));
    }
    return types.get(path);
  };
  const found = new Map();
  for (const path of paths) {
    const parents = [];
    for (const parent of parentsOf(path)) {
      parents.push(await lookUp(parent));
    }
    if (parents.some((parent) => parent && !parent.isDirectory())) {
      found.set(path, { blocked: true });
      continue;
    }
    const entry = parents.includes(undefined) ? undefined : await lookUp(path);
    if (entry) {
      found.set(path, entry.isFile() ? { sha256: await remote.hash(`${root}/${path}`) } : { blocked: true });
    }
  }
  return found;
}

async function prepareUpload(remote, place, build, { adopt }) {
  await assertRoot(remote, place.root);
  const manifest = await readManifest(remote, place);
  if (manifest && !manifest.complete) {
    throw new WebmiaError("The last change was interrupted and the site may be mixed", {
      next: UNDO,
    });
  }
  const paths = new Set([...build.files.map((file) => file.path), ...Object.keys(manifest?.files ?? {})]);
  const plan = planUpload({
    files: build.files,
    manifest,
    remote: await inspect(remote, place.root, paths),
    adopt,
  });
  if (plan.conflicts.length + plan.blocked.length > 0) {
    throw new WebmiaError("The server already has files that WebmIA did not upload; nothing was changed", {
      data: { conflicts: plan.conflicts, not_regular_files: plan.blocked },
      next: ["Use an empty folder, or add --adopt to replace the conflicts after a backup."],
    });
  }
  return { manifest, plan };
}

async function backUp(remote, place, { id, manifest, plan }) {
  const folder = `${place.backups}/${id}`;
  const saved = {};
  for (const path of [...plan.replace, ...plan.remove]) {
    await remote.write(`${folder}/files/${path}`, await remote.read(`${place.root}/${path}`));
    saved[path] = await remote.hash(`${folder}/files/${path}`);
  }
  const keep = plan.foreign.length > 0;
  const record = { version: 1, release: id, created: plan.create, saved, keep, previous: manifest };
  await writeRecord(remote, `${folder}/backup.json`, record);
}

/** Deletes the oldest backups. Returns those it could not: the site is already published by then. */
async function pruneBackups(remote, place, current) {
  const names = (await remote.folders(place.backups)).filter(
    (name) => RELEASE_ID.test(name) && name !== current,
  );
  const failed = [];
  for (const id of names.sort().slice(0, -(KEPT_BACKUPS - 1))) {
    try {
      const backup = await readRecord(remote, `${place.backups}/${id}/backup.json`, backupSchema);
      if (!backup?.keep) {
        await remote.removeFolder(`${place.backups}/${id}`);
      }
    } catch {
      // Discarded: the caller tells the person which backups are still there.
      failed.push(id);
    }
  }
  return failed;
}

async function uploadFile(remote, place, { directory, path, expected, isNew }) {
  const content = await readFile(join(directory, "dist", path));
  if (sha256(content) !== expected) {
    throw new WebmiaError(`dist/${path} changed during the upload`, { next: UNDO });
  }
  const target = `${place.root}/${path}`;
  if (isNew && (await remote.lstat(target))) {
    throw new WebmiaError(`${path} appeared on the server during the upload; it was not replaced`, {
      next: UNDO,
    });
  }
  await remote.write(target, content);
}

const countChanges = (plan) => ({
  created: plan.create.length,
  replaced: plan.replace.length,
  removed: plan.remove.length,
  unchanged: plan.unchanged.length,
});

/** Uploads the plan. The record says "incomplete" until the end, so a cut is found and can be rolled back. */
async function upload(directory, site, build, { preview, adopt }) {
  const place = locate(site, preview);
  return withRemote(place.settings, async (remote) => {
    const { manifest, plan } = await prepareUpload(remote, place, build, { adopt });
    if (plan.create.length + plan.replace.length + plan.remove.length === 0) {
      return { url: place.url, release: manifest?.release, ...countChanges(plan) };
    }
    const id = releaseId(build.hash);
    const files = Object.fromEntries(build.files.map((file) => [file.path, file.sha256]));
    const record = { version: 1, release: id, root: place.root, files };
    await backUp(remote, place, { id, manifest, plan });
    await assertStill(remote, place, manifest?.release);
    await writeRecord(remote, place.manifest, { ...record, complete: false });
    const created = new Set(plan.create);
    for (const path of uploadOrder([...plan.create, ...plan.replace])) {
      await uploadFile(remote, place, { directory, path, expected: files[path], isNew: created.has(path) });
    }
    for (const path of plan.remove) {
      await remote.remove(`${place.root}/${path}`);
    }
    await assertStill(remote, place, id);
    await writeRecord(remote, place.manifest, { ...record, complete: true });
    // Discarded: the site is already published, and the answer says that the old backups stay.
    const failed = await pruneBackups(remote, place, id).catch(() => ["the list of backups"]);
    const old = failed.length > 0 ? failed : undefined;
    return { url: place.url, release: id, ...countChanges(plan), old_backups_not_deleted: old };
  });
}

/** Refuses a backup that is not, byte for byte, what was saved, before anything changes. */
async function assertBackupIntact(remote, place, backup) {
  const prefix = `backups/${backup.release}/files/`;
  const paths = Object.keys(backup.saved);
  const found = await inspect(
    remote,
    place.state,
    paths.map((path) => prefix + path),
  );
  const damaged = paths.filter((path) => found.get(prefix + path)?.sha256 !== backup.saved[path]);
  if (damaged.length > 0) {
    throw new WebmiaError("The backup on the server is damaged; nothing was changed", {
      data: { damaged },
      next: ["Build an earlier version of the site and publish it."],
    });
  }
}

async function prepareRollback(remote, place) {
  const manifest = await readManifest(remote, place);
  const path = `${place.backups}/${manifest?.release}/backup.json`;
  const backup = manifest && (await readRecord(remote, path, backupSchema));
  if (backup?.release !== manifest?.release || !backup) {
    throw new WebmiaError("There is no backup of the version before this one", {
      next: ["Build an earlier version of the site and publish it."],
    });
  }
  await assertBackupIntact(remote, place, backup);
  const current = await inspect(remote, place.root, [...backup.created, ...Object.keys(backup.saved)]);
  const blocked = [...current].filter(([, entry]) => entry.blocked).map(([name]) => name);
  if (blocked.length > 0) {
    throw new WebmiaError("Some files became links or folders on the server; nothing was changed", {
      data: { not_regular_files: blocked },
    });
  }
  return { manifest, backup, edited: editedByHand({ manifest, backup, remote: current }) };
}

/**
 * Puts aside what someone changed on the server after publishing, before the rollback replaces it. Each
 * copy is named by its content, so a repeated rollback never replaces an earlier one.
 */
async function saveEdited(remote, place, { backup, edited }) {
  if (edited.length === 0) {
    return;
  }
  const folder = `${place.backups}/${backup.release}`;
  await writeRecord(remote, `${folder}/backup.json`, { ...backup, keep: true });
  for (const path of edited) {
    const content = await remote.read(`${place.root}/${path}`);
    await remote.write(`${folder}/edited/${sha256(content).slice(0, 16)}/${path}`, content);
  }
}

async function restore(remote, place, { manifest, backup }) {
  const files = `${place.backups}/${backup.release}/files`;
  await writeRecord(remote, place.manifest, { ...manifest, complete: false });
  for (const path of uploadOrder(Object.keys(backup.saved))) {
    await remote.write(`${place.root}/${path}`, await remote.read(`${files}/${path}`));
  }
  for (const path of backup.created) {
    await remote.remove(`${place.root}/${path}`);
  }
  if (backup.previous) {
    await writeRecord(remote, place.manifest, backup.previous);
  } else {
    await remote.remove(place.manifest);
  }
}

export const sftp = {
  async check(_directory, site) {
    const { settings } = locate(site, false);
    return withRemote(settings, async (remote) => {
      const folders = [settings.remote_path, settings.preview_path].filter(Boolean);
      for (const folder of folders) {
        await assertRoot(remote, folder);
      }
      return { host: settings.host, folders };
    });
  },

  async plan(_directory, site, build, { preview, adopt }) {
    const place = locate(site, preview);
    return withRemote(place.settings, async (remote) => {
      const { plan } = await prepareUpload(remote, place, build, { adopt });
      return {
        address: place.url,
        folder: place.root,
        changes_live_site: !preview,
        ...countChanges(plan),
        replace: plan.replace,
        remove: plan.remove,
        not_written_by_webmia: plan.foreign,
      };
    });
  },

  preview: (directory, site, build, options) => upload(directory, site, build, { ...options, preview: true }),
  publish: (directory, site, build, options) =>
    upload(directory, site, build, { ...options, preview: false }),

  async rollbackPlan(_directory, site, { preview, to }) {
    if (to) {
      throw badInput("--to works only with Cloudflare; SFTP goes back one version at a time");
    }
    const place = locate(site, preview);
    return withRemote(place.settings, async (remote) => {
      const { backup, edited } = await prepareRollback(remote, place);
      return {
        address: place.url,
        changes_live_site: !preview,
        undoes: backup.release,
        returns_to: backup.previous?.release ?? "the state before WebmIA",
        restores: Object.keys(backup.saved).length,
        removes: backup.created.length,
        edited_by_hand: edited,
      };
    });
  },

  async rollback(_directory, site, { preview }) {
    const place = locate(site, preview);
    return withRemote(place.settings, async (remote) => {
      const prepared = await prepareRollback(remote, place);
      await saveEdited(remote, place, prepared);
      await restore(remote, place, prepared);
      const { backup, edited } = prepared;
      const restored = Object.keys(backup.saved).length;
      const kept = edited.length > 0 ? `${place.backups}/${backup.release}/edited` : undefined;
      return { url: place.url, undone: backup.release, restored, edited_files_kept_in: kept };
    });
  },
};
