#!/bin/sh
# Browser tests, three at a time. Pass engine names to run others: sh tests/browser.sh firefox webkit
cd "$(dirname "$0")/.." && sh tests/servers.sh > /dev/null
for e in ${@:-chromium}; do for p in draft ask target stops form recover motion many helper; do echo "$p $e"; done; done | xargs -P 3 -L 1 sh -c 'timeout=90; node tests/browser.mjs $0 $1 2>&1 | grep -vE "^ +at " | head -14'
