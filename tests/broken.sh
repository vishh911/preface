#!/bin/sh
# A Worker with no keys, and a Worker whose database has no tables. Both must fail politely. Starts its own servers and stops only those.
cd "$(dirname "$0")/.." && mkdir -p private/testdb3 private/testdb4
V="--ip 127.0.0.1 --var ENVIRONMENT:test --var TAVILY_BASE:http://127.0.0.1:1 --var GROQ_BASE:http://127.0.0.1:1"
npx wrangler d1 migrations apply preface-runs --local --persist-to private/testdb3 > /dev/null 2>&1 < /dev/null
npx wrangler dev --port 8792 --inspector-port 9792 --persist-to private/testdb3 $V --var TAVILY_API_KEY: --var GROQ_API_KEY: > private/dev-8792.log 2>&1 & A=$!
npx wrangler dev --port 8793 --inspector-port 9793 --persist-to private/testdb4 $V --var TAVILY_API_KEY:test --var GROQ_API_KEY:test > private/dev-8793.log 2>&1 & B=$!
trap 'kill $A $B 2>/dev/null' EXIT
for p in 8792 8793; do i=0; until curl -s -m 2 -o /dev/null http://127.0.0.1:$p/ || [ $i -gt 40 ]; do sleep 0.5; i=$((i + 1)); done; done
node tests/broken.mjs
