# Preface

Researches one prospect on public pages and drafts an email from a finding that connects to both the prospect's work and the seller's offer. If nothing connects, it holds and says why. It never sends anything.

## Run it
- `npm install`, copy `.dev.vars.example` to `.dev.vars` and add your own keys, `npm run db`, `npm run dev`, then open http://localhost:8787
- `npm test` unit and API. `npm run test:browser` three engines. `npm run test:layout` layout, contrast and axe. `node tests/cpu.mjs` processing time per stage. The last three need the stand-in servers from `tests/servers.sh`.
- `npm run test:live -- "Name" "Company" "Title" "domain" "Offer"` uses real quota: about 4 search credits and 4 or 5 model calls.

## Layout
- `public/` is the only public folder. Plain HTML, CSS and JS, no build. `core.js` state and actions, `targeting.js` rules, decisions, History and How it works, `view.js` drawing and screens, `ask.js` the assistant and the checks under the email, `flow.js` flow diagram and What's next, `list.js` import, waiting list and switcher, `faq.js` written by `node scripts/faq.mjs` from `worker/guide.js`, `start.js` motion, events and browser history, `api.js` server calls.
- `worker/index.js` routes, limits, sessions. `pipeline.js` stages and evidence checks. `fit.js` account tier rules. `prompts.js` model instructions. `providers.js` Tavily and Groq. D1 schema in `migrations/`.

## Rules that must hold
- Runs go one at a time. Two at once would only wait on the model's per-minute limit.
- Common questions are answered without a model call. Anything not built is marked Planned.
- A finding needs a link to the person AND to the offer, each with a real passage. Otherwise no draft.
- The model classifies. Code decides: quotes are matched to page text, and tiers come from fixed rules in `fit.js`.
- Missing evidence is Unknown or Uncertain, never Tier 3. Assumptions are labelled, provisional and never block.
- A confirmed exclusion or unmet must-have blocks the draft. Conflicting identity or title pauses it.
- Web pages are untrusted data. Seller notes never go into a public search.
- Never replace failed live research with a recorded example.
- Keys stay on the server. Never print, log or commit them. Never read `.dev.vars`.
- No deploy, push or publishing without the owner's approval.
- Keep each request near 10 ms of processing, the free plan's limit.
- Do not weaken a test to make it pass.
