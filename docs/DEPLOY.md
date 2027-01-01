# Deploying to Cloudflare (free plan)

Steps marked **You** need your account or keys. Do nothing here without the owner's approval.

1. **You:** `npx wrangler login`, then approve in the browser. Use your own account.
2. `npx wrangler whoami` and check it is the right account on the free plan. Check no Worker named `preface` or database named `preface-runs` already exists.
3. `npx wrangler d1 create preface-runs`, then put the returned ID in `wrangler.jsonc` as `database_id`. Leave `preview_database_id` as it is: it keeps the local database separate.
4. `npx wrangler d1 migrations apply preface-runs --remote`
5. `npx wrangler deploy`. It prints the address. Until the keys are added, the site says live research isn't available.
6. `node scripts/site.mjs https://the-printed-address`, then `node scripts/site.mjs --check`, then `npx wrangler deploy` again.
7. **You:** `npx wrangler secret put TAVILY_API_KEY`, then `npx wrangler secret put GROQ_API_KEY`. Type each key when asked. It isn't shown.
8. In a private window: one successful run, one hold or pause, Ask, History, copy, a phone size, and a second browser that must see nothing. This uses about 8 credits and 6 large-model requests.
9. In the Cloudflare dashboard, open the Worker's Metrics and check CPU time and errors. "Exceeded CPU" errors mean lowering the 30,000 character page limit in `worker/text.js` and `worker/pipeline.js`.

**Undo a bad version:** `npx wrangler rollback`. This doesn't undo database changes.
**Stop all spending:** set `RUNS_PER_DAY` and `ASKS_PER_DAY` to `"0"`, and `REWRITES_PER_DAY` to `"0"`, then deploy. Saved runs still open.
**Cleanup:** an hourly job deletes runs after 24 hours.
