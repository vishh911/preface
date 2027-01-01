#!/bin/sh
# API tests in four independent groups, side by side
cd "$(dirname "$0")/.." && sh tests/servers.sh > /dev/null
t() { node --test --test-reporter=spec --test-name-pattern="$1" tests/api.test.mjs > "private/api-$2.log" 2>&1; c=$?; echo "$2: $(grep -cE '^ +✔' "private/api-$2.log") passed, exit $c"; sed -n '/failing tests/,$p' "private/api-$2.log" | grep -vE '^ +at |^$' | head -45; }
t '^runs' runs & t '^service' failures & t '^drafts' drafts & t '^privacy' privacy & wait
