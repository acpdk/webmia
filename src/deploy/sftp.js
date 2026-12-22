import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { badInput, WebmiaError } from "../envelope.js";
import { putFile, remoteEntry, removeFile, survivingPath, withConnection } from "./sftp-connection.js";
import { backupSchema, manifestSchema, planUpload, RELEASE_ID, releaseId, uploadOrder } from "./sftp-plan.js";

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

async function readRecord(client, recordPath, schema) {
  const path = await survivingPath(client, recordPath);
  const entry = await remoteEntry(client, path);
  if (!entry) {
    return null;
  }
  const damaged = (cause) =>
    new WebmiaError(`${path} on the server is damaged; nothing was changed`, {
      cause,
      next: ["Check the folder by hand. Move the state folder away to start again with --adopt."],
    });
  if (entry.type !== "-" || entry.size > MAX_RECORD_BYTES) {
    throw damaged();
  }
  try {
    return schema.parse(JSON.parse(String(await client.get(path))));
  } catch (cause) {
    throw damaged(cause);
  }
}

const writeRecord = (client, path, record) => putFile(client, Buffer.from(JSON.stringify(record)), path);

async function assertRoot(client, root) {
  if ((await client.exists(root)) !== "d") {
    throw badInput(`${root} is not a folder on the server`, {
      next: ["Create it in the hosting panel, or correct the path in site.yaml."],
    });
  }
}

async function prepare(client, place, build, { adopt }) {
  await assertRoot(client, place.root);
  const manifest = await readRecord(client, place.manifest, manifestSchema);
  if (manifest && !manifest.complete) {
    throw new WebmiaError("The last upload was interrupted and the site may be mixed", {
      next: ["webmia deploy rollback (add --preview for the preview), then publish again"],
    });
  }
  const paths = new Set([...build.files.map((file) => file.path), ...Object.keys(manifest?.files ?? {})]);
  const remote = new Map();
  for (const path of paths) {
    const entry = await remoteEntry(client, `${place.root}/${path}`);
    if (entry) {
      remote.set(path, entry);
    }
  }
  const plan = planUpload({ files: build.files, manifest, remote, adopt });
  if (plan.conflicts.length + plan.blocked.length > 0) {
    throw new WebmiaError("The server already has files that WebmIA did not upload; nothing was changed", {
      data: { conflicts: plan.conflicts, not_regular_files: plan.blocked },
      next: ["Use an empty folder, or add --adopt to replace the conflicts after a backup."],
    });
  }
  return { manifest, plan };
}

async function backUp(client, place, { id, manifest, plan }) {
  const folder = `${place.backups}/${id}`;
  const saved = [...plan.replace, ...plan.remove];
  for (const path of saved) {
    await putFile(client, await client.get(`${place.root}/${path}`), `${folder}/files/${path}`);
  }
  const record = { version: 1, release: id, created: plan.create, saved, previous: manifest };
  await writeRecord(client, `${folder}/backup.json`, record);
}

async function pruneBackups(client, place) {
  const entries = await client.list(place.backups);
  const ids = entries.map((entry) => entry.name).filter((name) => RELEASE_ID.test(name));
  for (const id of ids.sort().slice(0, -KEPT_BACKUPS)) {
    await client.rmdir(`${place.backups}/${id}`, true);
  }
}

async function upload(directory, site, build, { preview, adopt }) {
  const place = locate(site, preview);
  return withConnection(place.settings, async (client) => {
    const { manifest, plan } = await prepare(client, place, build, { adopt });
    if (plan.create.length + plan.replace.length + plan.remove.length === 0) {
      return { url: place.url, release: manifest?.release, ...countChanges(plan) };
    }
    const id = releaseId(build.hash);
    const files = Object.fromEntries(build.files.map((file) => [file.path, file.sha256]));
    const record = { version: 1, release: id, files };
    await backUp(client, place, { id, manifest, plan });
    // Marked as incomplete first: a cut from here on is found, and undone with rollback.
    await writeRecord(client, place.manifest, { ...record, complete: false });
    for (const path of uploadOrder([...plan.create, ...plan.replace])) {
      await putFile(client, await readFile(join(directory, "dist", path)), `${place.root}/${path}`);
    }
    for (const path of plan.remove) {
      await client.delete(`${place.root}/${path}`);
    }
    await writeRecord(client, place.manifest, { ...record, complete: true });
    await pruneBackups(client, place);
    return { url: place.url, release: id, ...countChanges(plan) };
  });
}

const countChanges = (plan) => ({
  created: plan.create.length,
  replaced: plan.replace.length,
  removed: plan.remove.length,
  unchanged: plan.unchanged.length,
});

async function readBackup(client, place) {
  const manifest = await readRecord(client, place.manifest, manifestSchema);
  const backup =
    manifest && (await readRecord(client, `${place.backups}/${manifest.release}/backup.json`, backupSchema));
  if (!backup || backup.release !== manifest.release) {
    throw new WebmiaError("There is no backup of the version before this one", {
      next: ["Build an earlier version of the site and publish it."],
    });
  }
  return backup;
}

export const sftp = {
  async check(_directory, site) {
    const { settings } = locate(site, false);
    return withConnection(settings, async (client) => {
      const folders = [settings.remote_path, settings.preview_path].filter(Boolean);
      for (const folder of folders) {
        await assertRoot(client, folder);
      }
      return { host: settings.host, folders };
    });
  },

  async plan(_directory, site, build, { preview, adopt }) {
    const place = locate(site, preview);
    return withConnection(place.settings, async (client) => {
      const { plan } = await prepare(client, place, build, { adopt });
      return {
        address: place.url,
        folder: place.root,
        changes_live_site: !preview,
        ...countChanges(plan),
        replace: plan.replace,
        remove: plan.remove,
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
    return withConnection(place.settings, async (client) => {
      const backup = await readBackup(client, place);
      return {
        address: place.url,
        undoes: backup.release,
        returns_to: backup.previous?.release ?? "the state before WebmIA",
        restores: backup.saved.length,
        removes: backup.created.length,
      };
    });
  },

  async rollback(_directory, site, { preview }) {
    const place = locate(site, preview);
    return withConnection(place.settings, async (client) => {
      const backup = await readBackup(client, place);
      const folder = `${place.backups}/${backup.release}/files`;
      for (const path of uploadOrder(backup.saved)) {
        await putFile(client, await client.get(`${folder}/${path}`), `${place.root}/${path}`);
      }
      for (const path of backup.created) {
        await removeFile(client, `${place.root}/${path}`);
      }
      if (backup.previous) {
        await writeRecord(client, place.manifest, backup.previous);
      } else {
        await removeFile(client, place.manifest);
      }
      return { url: place.url, undone: backup.release, restored: backup.saved.length };
    });
  },
};
