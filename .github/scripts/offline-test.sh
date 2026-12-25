#!/bin/sh
# Checks that offline.sh takes away what it says: the network, the variables of the runner, the rights to
# get more of them and the way to write in .git. Runs in ci-fast, before anything relies on it.
set -eu
offline="$(dirname "$0")/offline.sh"

fail() {
    echo "::error::offline.sh: $1"
    exit 1
}

"$offline" true || fail "cannot run a command"

status=0
"$offline" curl -sS --max-time 5 https://registry.npmjs.org > /dev/null 2>&1 || status=$?
case $status in
    6 | 7) ;;
    *) fail "curl exited with $status, not 6 or 7: the network is there" ;;
esac

WEBMIA_PROBE=1 "$offline" sh -c 'test -z "${WEBMIA_PROBE:-}"' || fail "a variable of the runner went through"
"$offline" sudo -n true 2> /dev/null && fail "sudo works"
"$offline" touch .git/probe 2> /dev/null && fail ".git can be written"
"$offline" sh -c 'test -z "$(find /run -type s 2> /dev/null)"' || fail "/run shows the local services"

echo "offline.sh isolates what it runs."
