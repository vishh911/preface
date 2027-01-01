# Preface

Preface researches one sales prospect on public web pages and drafts a first email from something real that connects to both that person's work and what you sell. If nothing connects, it holds and says why. It never sends anything.

**Try it:** https://preface.vishh911.workers.dev
**How it works:** https://preface.vishh911.workers.dev/how-it-works

Built for problem statement PS-3, "Personalised outreach: from prospect to draft".

## What a run does
1. **Plan.** A model turns the prospect and the offer into up to three searches.
2. **Find and read.** Up to five public pages are opened and cut into exact passages. If several don't load, the next best are tried once.
3. **Check the person.** A page must show this person at this company. A different title or employer pauses the run and asks you.
4. **Check the company.** Each of your criteria is supported, contradicted or uncertain. Fixed rules turn that into a tier.
5. **Compare findings.** A finding needs a link to the person and to the offer, each with a real passage. Otherwise there is no draft.
6. **Write and check.** One model call writes the email, and another compares every line with its source.
7. **You review.** Edit the draft, then copy it or open it in Gmail. You add the address and press send.

Every stage shows as it happens. All research lists each run with its status, reason and output.

## Edge cases it handles on purpose
| Case | What happens |
|---|---|
| The title or employer is out of date | Pauses and asks which is right |
| The news is really about a colleague | Not credited to the prospect |
| Nothing connects to the offer | Holds, with the reason. No generic email |
| The company meets one of your exclusions | Holds, however good the finding is |

## The main design choice
The model classifies and code decides. Quotes are matched against the page text, and tiers come from fixed rules, so an invented quote or an unsupported tier can't reach the draft. The reasons and costs are in [DECISIONS.md](DECISIONS.md).

## How it is built
Plain HTML, CSS and JavaScript in `public/`, and one Cloudflare Worker with a D1 database in `worker/`. Tavily does the search and Groq runs the open models `gpt-oss-120b` and `gpt-oss-20b`. Everything runs on free plans. API keys stay on the server. Research is private to the browser that started it and is deleted after 24 hours.

## Run it yourself
You need Node 22 and free Tavily and Groq keys.

```bash
npm install
cp .dev.vars.example .dev.vars   # then add your two keys
npm run db
npm run dev                      # http://localhost:8787
```

`npm test` runs the unit, API and page tests. Browser, layout and accessibility checks are in [TEST_CASES.md](TEST_CASES.md). They use a stand-in for the search and model services, so failures can be forced.

## Limits worth knowing
- Results vary between runs, because search results and model answers change.
- New research is limited each day: 8 runs per visitor and 20 overall.
- It reads public pages only, and does not read LinkedIn.

More in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

The Familjen Grotesk font is used under the [SIL Open Font License](public/assets/fonts/OFL-LICENSE.txt).
