import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";
import { parseSite } from "../../src/site-file.js";

export const FIXTURE = fileURLToPath(new URL("../fixtures/site.yaml", import.meta.url));

/** The example site file as text, after `change` edits its data. */
export async function siteSource(change = () => undefined) {
  const data = parse(await readFile(FIXTURE, "utf8"));
  change(data);
  return stringify(data);
}

export const exampleSite = async (change) => parseSite(await siteSource(change));

export const sftpDeploy = (settings = {}) => ({
  target: "sftp",
  sftp: {
    host: "127.0.0.1",
    user: "tester",
    remote_path: "public",
    state_path: "webmia-state",
    ...settings,
  },
});
