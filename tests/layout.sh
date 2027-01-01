#!/bin/sh
cd "$(dirname "$0")/.." && sh tests/servers.sh > /dev/null && node tests/fixtures.mjs || exit 1
printf '%s\n' '0 4' '1 4' '2 4' '3 4' contrast | xargs -P 3 -L 1 sh -c 'node tests/layout.mjs $0 $1 2>&1 | head -24'
