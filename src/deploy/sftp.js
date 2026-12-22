import { readFile } from "node:fs/promises";
import { join, posix } from "node:path";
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
  const manifest = await readRecord(remote, place.manifest, manifestSchema);
  if (manifest && !manifest.complete) {
    throw new WebmiaError("The last change was interrupted and the site may be mixed", {
      next: ["webmia deploy rollback (add --preview for the preview), then publish again"],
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

async function pruneBackups(remote, place, current) {
  const names = (await remote.folders(place.backups)).filter(
    (name) => RELEASE_ID.test(name) && name !== current,
  );
  for (const id of names.sort().slice(0, -(KEPT_BACKUPS - 1))) {
    const backup = await readRecord(remote, `${place.backups}/${id}/backup.json`, backupSchema);
    if (!backup?.keep) {
      await remote.removeFolder(`${place.backups}/${id}`);
    }
  }
}

const countChanges = (plan) => ({
  created: plan.create.length,
  replaced: plan.replace.length,
  removed: plan.remove.length,
  unchanged: plan.unchanged.length,
});

async function upload(directory, site, build, { preview, adopt }) {
  const place = locate(site, preview);
  return withRemote(place.settings, async (remote) => {
    const { manifest, plan } = await prepareUpload(remote, place, build, { adopt });
    if (plan.create.length + plan.replace.length + plan.remove.length === 0) {
      return { url: place.url, release: manifest?.release, ...countChanges(plan) };
    }
    const id = releaseId(build.hash);
    const files = Object.fromEntries(build.files.map((file) => [file.path, file.sha256]));
    const record = { version: 1, release: id, files };
    await backUp(remote, place, { id, manifest, plan });
    // Marked as incomplete first: a cut from here on is found, and undone with rollback.
    await writeRecord(remote, place.manifest, { ...record, complete: false });
    for (const path of uploadOrder([...plan.create, ...plan.replace])) {
      await remote.write(`${place.root}/${path}`, await readFile(join(directory, "dist", path)));
    }
    for (const path of plan.remove) {
      await remote.remove(`${place.root}/${path}`);
    }
    await writeRecord(remote, place.manifest, { ...record, complete: true });
    await pruneBackups(remote, place, id);
    return { url: place.url, release: id, ...countChanges(plan) };
  });
}

async function prepareRollback(remote, place) {
  const manifest = await readRecord(remote, place.manifest, manifestSchema);
  const path = `${place.backups}/${manifest?.release}/backup.json`;
  const backup = manifest && (await readRecord(remote, path, backupSchema));
  if (backup?.release !== manifest?.release || !backup) {
    throw new WebmiaError("There is no backup of the version before this one", {
      next: ["Build an earlier version of the site and publish it."],
    });
  }
  const current = await inspect(remote, place.root, [...backup.created, ...Object.keys(backup.saved)]);
  const blocked = [...current].filter(([, entry]) => entry.blocked).map(([name]) => name);
  if (blocked.length > 0) {
    throw new WebmiaError("Some files became links or folders on the server; nothing was changed", {
      data: { not_regular_files: blocked },
    });
  }
  return { manifest, backup, edited: editedByHand({ manifest, backup, remote: current }) };
}

/** Puts aside what someone changed on the server after publishing, before the rollback replaces it. */
async function saveEdited(remote, place, { backup, edited }) {
  if (edited.length === 0) {
    return;
  }
  const folder = `${place.backups}/${backup.release}`;
  await writeRecord(remote, `${folder}/backup.json`, { ...backup, keep: true });
  for (const path of edited) {
    await remote.write(`${folder}/edited/${path}`, await remote.read(`${place.root}/${path}`));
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
