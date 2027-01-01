# Release report, 1 January 2027

**Ready to deploy once approved.** No release blocker is known. Nothing has been published, and no live research was run in this phase. The live site still needs its own short check after deployment, because the deployed version has never run.

## 1. Assignment (PS-3)
| Asked for | Status |
|---|---|
| Accepts a real prospect, runs live, produces a real draft | Met. 30 recorded live runs, 17 ended in a draft |
| Finds a real signal and judges relevance | Met. Needs a link to the person and to the offer, each with a passage |
| A person reviews before anything is sent | Met. It can't send |
| Live view of each stage | Met. Each step is real work on the server |
| Dashboard of history, status and outputs | Met. All research and Needs review, kept for 24 hours |
| 2 to 4 meaningful edge cases | Met. Out-of-date title or employer, a colleague's news, no link to the offer, a confirmed exclusion |
| Live link and five-minute video | Waiting for deployment and your recording |

## 2. Implemented in this phase
- Ask about this research: nine suggested questions answered from saved evidence with no model call. Unusual typed questions use the smaller model, this run only, eight a run. A shorter email can be previewed, used and undone.
- Back, Forward and refresh keep the screen. The address holds a random run number, never prospect details.
- Public How Preface works page, search metadata, social image, robots and 404.

## 3. Deferred
Spreadsheet import, LinkedIn message, accounts and sending. All optional, and each adds risk on the deadline.

## 4. Faults found and fixed
- A vague remark could beat a concrete launch as the opening. A fixed rule now prefers the specific event. Replaying the recorded decisions changes one of 30.
- A set-aside finding could show praise as its reason. It now shows the check it failed.
- A namesake on a page that never mentions the company could be accepted.
- Cleaning all pages in one request could take about 20 to 25 ms of processing. Cloudflare's free plan allows 10. Pages are now handled one per request and cut at 30,000 characters.
- A server fault said "you're offline" and retried for ever. It is now named correctly, retried six times, then waits for you.
- Missing setup was shown only after submitting. It now shows first.
- App limits allowed more runs than the free model. Lowered.
- Labels overlapped at 520 and about 1340 to 1365 wide. Dark pages flashed light on loading.

## 5. Tests
| Suite | Result |
|---|---|
| Unit, API, public pages, missing keys and broken database | 15, 40, 7 and 6, all pass |
| Behaviour in Chromium, Firefox, WebKit | 286, 284, 284, all pass |
| Layout | 1,246 checks, all pass |
| Contrast | 184 checks, all pass |
| axe accessibility rules | 72 of 72 screens |

These use a stand-in for Tavily and Groq, so faults can be forced.

## 6. Browsers and sizes
Every size in the brief plus both sides of each layout change, 320x568 to 2560x1440. Both themes, 200% zoom and rotation. All emulated. Not tested on real phones, real Safari or with a screen reader.

## 7. Live provider evidence
30 real runs on 1 January before this phase: 17 drafts, 11 held, 1 paused, 1 technical failure. Median 9.9 s, longest 44.6 s with rate-limit waits. Main model `openai/gpt-oss-120b`, draft check `openai/gpt-oss-20b`. Recorded examples exist only in the page's illustrations. No server code can return them, and a test checks this.

**Not yet run live:** the changes in section 4, typed questions, and the smaller model standing in for the larger one. They are tested with the stand-in only.

## 8. Research and email quality
Openings are specific and sourced. Weak spots: closing lines can sound alike, and the middle paragraph is a suggestion that needs reading. The model prompts for research and drafting were not changed, because a change can't be checked without live calls.

## 9. Accessibility
No automated violations. Keyboard, focus return, announcements, reduced motion and a pause control are covered by tests. No manual screen reader check.

## 10. Search and AI search
Both pages explain the product in plain HTML with one heading, title, description and accurate structured data. Googlebot and OAI-SearchBot are allowed. Research responses are marked noindex and sit behind a private cookie. The canonical address, sitemap and social image link need the real address, set by `scripts/site.mjs`. Indexing can't be promised.

## 11. Security and privacy
No key patterns in tracked files or Git history. Strict content policy, same-site checks, private cookie, 24-hour deletion. Visitors can't read each other's runs. Page text is treated as data. Inputs go to Tavily and Groq, and the site says so.

## 12. Use and capacity
| | Free allowance | One run | Capacity |
|---|---|---|---|
| Groq, each model | 100 requests and 200,000 tokens a day, 10 requests and 8,000 tokens a minute | 3 or 4 large-model requests, 9,000 to 10,600 tokens in all | About 20 runs a day |
| Tavily | 1,000 credits a month | 4 credits | About 250 runs a month, or 8 a day if steady |
| Cloudflare | 100,000 requests a day, 10 ms processing each | About 15 requests | Far above the others |

- App limits: 20 new runs a day, 8 a visitor, 10 rewrites, 40 typed questions, 850 Tavily credits a month. These are the app's own and can only be lower than the provider's.
- Groq's page labels its table as Developer plan limits. Independent sources give the same figures for free accounts. Check your Groq console for your exact limits.
- Neither provider states the exact reset time. Groq's remaining count rose again between our runs, so it seems to refill during the day.
- Last reading: 19 large-model requests left, which is 4 to 6 runs, before any refill. About 120 Tavily credits used this month.
- Local testing, the live site and the demo share these allowances.

Speed: first content in 0.2 s on desktop and 0.7 s on a simulated slow phone, no layout shift, 53 KB of page code compressed.

## 13. Remaining problems
| Class | Problem |
|---|---|
| Release blocker | None known |
| Important | Processing time must be read on Cloudflare after deployment. Locally, reading a page is typically 7 ms, with peaks above 10 |
| Important | One live run is needed after deployment to confirm this phase's changes |
| Important | The smaller model's judgement hasn't been measured |
| Cosmetic | Closing lines can sound alike |
| Optional | Import, accounts, reply tracking |

## 14. Deployment readiness
The build check passes at 78 KB. Only `public/` is published. The database is still a placeholder and Wrangler is signed out.

## 15. What you need to do
See [DEPLOY.md](DEPLOY.md). Only you can sign in to Cloudflare, accept its terms and type the two keys.
