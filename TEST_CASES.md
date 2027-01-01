# Test record, 1 January 2027

## Automated
| Suite | Result |
|---|---|
| Unit | 15 of 15 |
| API: runs 14, failures 9, drafts 2, privacy 8 | 33 of 33 |
| Chromium, Firefox, WebKit behaviour | 217, 215 and 215, no failures |
| Layout at 20 widths, 320 to 2560 | 864 checks, no failures |
| Contrast, both themes | 172 checks, no failures |
| axe accessibility rules | 68 of 68 screens, no violations |

These use a stand-in for Tavily and Groq so failures can be forced. They cover timeouts, rate limits, unusable answers, partial pages, injected instructions, double submit, late replies, refresh, isolation between visitors, failed copy, reopening with no calls and rewriting with no search.

## Live, real services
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

## Faults found by live runs and fixed
- Assumed criteria described the company, so Tier 1 was nearly automatic.
- On a hold with both offer-only and unrelated pages, the two groups overlapped. A fixture now covers it.
- A rate limit on a second attempt failed the run. It now keeps the first draft.
- Stopping could lose to a stage already in progress.

Not tested: see KNOWN_ISSUES.md.
