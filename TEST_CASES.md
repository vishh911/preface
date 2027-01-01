# Test record, 1 January 2027

## Automated
| Suite | Result |
|---|---|
| Unit | 18 of 18 |
| API: runs 22, failures 10, drafts 2, privacy 8 | 42 of 42 |
| Public pages and address script | 8 of 8 |
| Missing keys, broken database | 6 of 6 |
| Chromium, Firefox, WebKit behaviour | 364, 360 and 360. A few Firefox groups timed out when everything ran at once, and passed when run alone |
| Layout at 27 sizes, 320x568 to 2560x1440 | 1,435 checks, no failures |
| Contrast, both themes | 212 checks, no failures |
| axe accessibility rules | 80 of 80 screens, no violations |
| 200% zoom and rotation | 39 of 39 |

These use a stand-in for Tavily and Groq so failures can be forced. They cover timeouts, rate limits, unusable answers, partial pages, injected instructions, double submit, late replies, refresh, isolation between visitors, failed copy, reopening with no calls and rewriting with no search.

## Live, real services
All before the final testing phase, which made no live calls.

| Prospect and offer | Expected | Result |
|---|---|---|
| Khilan Haria, Razorpay, AI assistant testing | Draft | Draft, provisional Tier 2, 9.1 s, 3 searches, 4 calls |
| Khilan Haria, earlier title | Pause | Paused on "Chief Product Officer", 6.7 s (before the revision) |
| Khilan Haria, warehouse docks | Hold | Held, 7.9 s (before the revision) |
| Shashank Kumar, Razorpay, after Khilan | Judge again, reuse company pages | Held, 2 searches instead of 3, 30.8 s with a rate limit wait |
| Des Traynor, Intercom, support review, with targeting | Draft | Draft, Tier 1, 15.5 s |
| Des Traynor, Intercom, refrigerated lorries | Hold | Held, company fit Unknown, 10.7 s |
| Ivan Zhao, Notion | Draft | Draft, 19 s (before the revision) |
| Fergal Reid, Intercom | Hold | Held, the page doesn't mention them (before the revision) |

## Live, published site, evening of 1 January
| Prospect and offer | Result |
|---|---|
| Khilan Haria, earlier title, imported from a list | Paused on the title, 13 s |
| Marie Myers, Hewlett Packard Enterprise, AI for finance teams | Held twice, wrongly. Causes fixed, then a draft from a February 2026 article |

## Faults found by live runs and fixed
- The passage about the offer was read but not shown to the model, because biography passages ranked higher.
- Quotes the model shortened with dots were dropped as not on the page.
- Searches that used a company's short name were replaced with a poor one.
- Assumed criteria described the company, so Tier 1 was nearly automatic.
- On a hold with both offer-only and unrelated pages, the two groups overlapped. A fixture now covers it.
- A rate limit on a second attempt failed the run. It now keeps the first draft.
- Stopping could lose to a stage already in progress.

Not tested: see KNOWN_ISSUES.md.

## Change round of 1 January 2027, evening

| Area | What is checked | Where |
|---|---|---|
| Lists | CSV and .xlsx read in the browser, quoted cells, other separators, unknown columns, repeats, rows with no name, damaged and empty files, HTML in a cell stays text, five at most | `browser.mjs many` |
| Waiting list | One run at a time, each with its own outcome, remove, refresh keeps the rest, a second search waits its turn | `browser.mjs many` |
| Moving between results | Previous, next, switcher, download as CSV with formulas kept as text | `browser.mjs many` |
| Research again, skip, stop, continue, leave and return | Ends on the same result with its draft | `browser.mjs many` |
| Assistant | Opens on every screen, common questions make no call, unusual ones make one, says when it doesn't know, Escape, sits beside the page or covers it on small screens | `browser.mjs helper`, `ask`, `api.test.mjs` |
| FAQ | Same text on the page, in structured data and in the assistant | `site.test.mjs` |
| What's next | Every unbuilt connection says Planned | `browser.mjs many` |

Changed on purpose: questions moved from the result page to the assistant, so the tests open it with the Ask button. The layout checker now ignores what the assistant covers on small screens, and answers scrolled out of its list. "History" is now "All research".
