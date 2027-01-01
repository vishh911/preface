#!/bin/sh
# Starts the stand-in and two local Workers: normal limits for most tests, tiny limits for the quota tests. Test data stays in private/testdb.
cd "$(dirname "$0")/.." && mkdir -p private/testdb private/testdb2
V="--var ENVIRONMENT:test --var TAVILY_BASE:http://127.0.0.1:8799 --var GROQ_BASE:http://127.0.0.1:8799 --var TAVILY_API_KEY:test --var GROQ_API_KEY:test"
up() { curl -s -m 2 -o /dev/null "http://127.0.0.1:$1/"; }
up 8799 || (nohup node tests/standin.mjs > private/standin.log 2>&1 & echo $! > private/standin.pid)
for s in "8790 private/testdb 9999 9999" "8791 private/testdb2 3 2"; do
  set -- $s
  up $1 && continue
  npx wrangler d1 migrations apply preface-runs --local --persist-to $2 > /dev/null 2>&1 < /dev/null
  nohup npx wrangler dev --port $1 --inspector-port $(($1 + 1000)) --ip 127.0.0.1 --persist-to $2 $V --var RUNS_PER_DAY:$3 --var RUNS_PER_VISITOR:$4 --var REWRITES_PER_DAY:9999 --var ASKS_PER_DAY:9999 --var CREDITS_PER_MONTH:99999 > private/dev-$1.log 2>&1 &
done
for p in 8799 8790 8791; do i=0; until up $p || [ $i -gt 40 ]; do sleep 0.5; i=$((i + 1)); done; done
echo ready
