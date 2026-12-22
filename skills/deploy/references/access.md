# Access to each host

The user runs these commands on their own computer, in the terminal from which they then start the
agent: an agent that is already running does not see variables set elsewhere. Otherwise the user runs
the `deploy` commands and passes on the answers. Secrets stay in their terminal or password
manager: do not ask to see them, and do not print environment variables.

## Cloudflare

- On a computer with a browser: `npx wrangler@4.173.1 login`.
- Without a browser: create a token from the "Edit Cloudflare Workers" template, limited to one
  account, and set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment.
- With several accounts, set `CLOUDFLARE_ACCOUNT_ID` too.

`webmia deploy check` names the account that will be used. Confirm it with the user.

## SFTP

Set one of these in the environment:

- `WEBMIA_SFTP_KEY`: the path of a private key (recommended). `WEBMIA_SFTP_KEY_PASSPHRASE` if it
  has a passphrase.
- `WEBMIA_SFTP_PASSWORD`: the password.
- Nothing, if an SSH agent is running.

To type a password without leaving it in the shell's history: `read -rs WEBMIA_SFTP_PASSWORD &&
export WEBMIA_SFTP_PASSWORD`.

The hosting panel shows the host, the port, the user, the public folder and often the server's
fingerprint. A plan that offers only FTP or FTPS cannot be used: FTP sends the password unprotected
and WebmIA does not support FTPS yet.

Last verified: 2026-12-22 against Wrangler 4.173.1.
