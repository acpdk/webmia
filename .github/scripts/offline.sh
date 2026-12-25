#!/bin/sh
# Runs a command with no network, as the calling user: in new network and mount
# namespaces that hold only the loopback interface, with an empty /run so no
# local service can reach out for it. The command cannot use sudo, sees only the
# variables named below, and .git is read-only. Needs sudo, unshare, mount,
# setpriv and ip, which Ubuntu's runner images have. See docs/runner.md.
set -eu
if [ "$#" -eq 0 ]; then
    echo "usage: offline.sh <command> [<argument>...]" >&2
    exit 2
fi
exec sudo unshare --net --mount -- sh -c '
    set -eu
    ip link set lo up
    mount -t tmpfs -o mode=755 none /run
    mount --bind .git .git
    mount -o remount,bind,ro .git
    uid=$1 gid=$2 user=$3 home=$4 path=$5
    shift 5
    exec setpriv --reuid="$uid" --regid="$gid" --clear-groups --no-new-privs \
        env -i USER="$user" LOGNAME="$user" HOME="$home" PATH="$path" \
        LANG=C.UTF-8 CI=true npm_config_offline=true "$@"
' offline "$(id -u)" "$(id -g)" "$(id -un)" "$HOME" "$PATH" "$@"
