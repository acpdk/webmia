import { createHash, generateKeyPairSync } from "node:crypto";
import fs from "node:fs";
import { join, normalize } from "node:path";
import ssh2 from "ssh2";

const { Server, utils } = ssh2;
const { STATUS_CODE: STATUS } = utils.sftp;

const statusOf = (cause) => (cause.code === "ENOENT" ? STATUS.NO_SUCH_FILE : STATUS.FAILURE);

/**
 * Answers SFTP requests with the files of `root`. `control` can fail or ignore operations. It has no
 * posix-rename@openssh.com, as on many shared hosts.
 */
function serveFiles(sftp, root, control) {
  const handles = new Map();
  let nextHandle = 0;
  const local = (path) => join(root, normalize(`/${path}`));
  const open = (value) => {
    const handle = Buffer.from(String(nextHandle++));
    handles.set(handle.toString(), value);
    return handle;
  };
  const answer = (operation, action) =>
    sftp.on(operation, (id, ...args) => {
      if (control.ignore(operation)) return;
      try {
        if (control.failOn(operation, String(args[0]))) throw new Error("injected failure");
        if (action(id, ...args) !== false) sftp.status(id, STATUS.OK);
      } catch (cause) {
        sftp.status(id, statusOf(cause), cause.message);
      }
    });
  const attributes = (stat) => ({
    mode: stat.mode,
    uid: 0,
    gid: 0,
    size: stat.size,
    atime: 0,
    mtime: 0,
  });
  const sendStat = (read) => (id, path) => {
    sftp.attrs(id, attributes(read(local(path))));
    return false;
  };

  answer("REALPATH", (id, path) => {
    const filename = normalize(`/${path}`);
    sftp.name(id, [{ filename, longname: filename, attrs: {} }]);
    return false;
  });
  answer("STAT", sendStat(fs.statSync));
  answer("LSTAT", sendStat(fs.lstatSync));
  answer("OPEN", (id, path, flags) => {
    sftp.handle(id, open({ file: fs.openSync(local(path), utils.sftp.flagsToString(flags)) }));
    return false;
  });
  answer("FSTAT", (id, handle) => {
    sftp.attrs(id, attributes(fs.fstatSync(handles.get(handle.toString()).file)));
    return false;
  });
  answer("FSETSTAT", () => undefined);
  answer("SETSTAT", () => undefined);
  answer("READ", (id, handle, offset, length) => {
    const buffer = Buffer.alloc(length);
    const read = fs.readSync(handles.get(handle.toString()).file, buffer, 0, length, offset);
    if (read === 0) sftp.status(id, STATUS.EOF);
    else sftp.data(id, buffer.subarray(0, read));
    return false;
  });
  answer("WRITE", (_id, handle, offset, data) => {
    fs.writeSync(handles.get(handle.toString()).file, data, 0, data.length, offset);
  });
  answer("CLOSE", (_id, handle) => {
    const { file } = handles.get(handle.toString());
    if (file !== undefined) fs.closeSync(file);
    handles.delete(handle.toString());
  });
  answer("OPENDIR", (id, path) => {
    sftp.handle(id, open({ entries: fs.readdirSync(local(path), { withFileTypes: true }), path }));
    return false;
  });
  answer("READDIR", (id, handle) => {
    const folder = handles.get(handle.toString());
    if (folder.entries.length === 0) {
      sftp.status(id, STATUS.EOF);
      return false;
    }
    const names = folder.entries.splice(0).map((entry) => ({
      filename: entry.name,
      longname: `${entry.isDirectory() ? "d" : "-"}rw-r--r-- 1 0 0 0 Jan 1 00:00 ${entry.name}`,
      attrs: attributes(fs.lstatSync(join(local(folder.path), entry.name))),
    }));
    sftp.name(id, names);
    return false;
  });
  answer("MKDIR", (_id, path) => fs.mkdirSync(local(path)));
  answer("RMDIR", (_id, path) => fs.rmdirSync(local(path)));
  answer("REMOVE", (_id, path) => fs.unlinkSync(local(path)));
  answer("RENAME", (_id, from, to) => {
    if (fs.existsSync(local(to))) throw new Error("the target exists");
    fs.renameSync(local(from), local(to));
  });
  sftp.on("EXTENDED", (id) => sftp.status(id, STATUS.OP_UNSUPPORTED));
}

/** The key comes from Node.js: about one in 256 of those that ssh2 makes cannot be read back by ssh2. */
const newHostKey = () =>
  generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
    privateKeyEncoding: { type: "sec1", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  }).privateKey;

/** Starts an SSH server on this computer that accepts one user and password. */
export async function startSftpServer(root, { password = "test-password" } = {}) {
  const key = newHostKey();
  const control = { failOn: () => false, ignore: () => false, logins: 0 };
  const clients = new Set();
  control.drop = () => {
    for (const client of clients) client.end();
  };
  const server = new Server({ hostKeys: [key] }, (client) => {
    clients.add(client);
    client.setNoDelay(true);
    client.on("error", () => undefined);
    client.on("close", () => clients.delete(client));
    client.on("authentication", (context) => {
      control.logins++;
      if (context.method === "password" && context.password === password) context.accept();
      else context.reject(["password"]);
    });
    client.on("session", (accept) =>
      accept().on("sftp", (acceptSftp) => {
        if (!control.ignore("SFTP")) serveFiles(acceptSftp(), root, control);
      }),
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const digest = createHash("sha256").update(utils.parseKey(key).getPublicSSH()).digest("base64");
  return {
    port: server.address().port,
    hostKey: `SHA256:${digest.replace(/=+$/, "")}`,
    control,
    close: () =>
      new Promise((resolve) => {
        for (const client of clients) client.end();
        server.close(resolve);
      }),
  };
}
