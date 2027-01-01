# Known issues

- **Results vary.** Search and model answers change between runs. The same prospect can get a different finding, or a hold.
- **Free limits.** Groq allows few calls a minute, so a run can pause 10 to 20 seconds. Running two at once makes this likelier. Daily caps: 20 new runs, 8 a visitor, 10 rewrites, 40 typed questions.
- **Smaller model fallback.** Tested with a stand-in service, not by exhausting the real daily limit.
- **Long pages are cut.** Only the first 30,000 characters of a page are read.
- **Processing time.** Research stages were measured on a Mac. Only light requests were checked on Cloudflare.
- **Typed questions.** Only a few were tried on the live model. Some get an honest "no answer".
- **Some pages don't load.** Sites that block readers are marked "Didn't load" and not used. LinkedIn is usually one.
- **Third-party copies.** A finding can come from a page republishing an interview. The source is always shown, so check it.
- **Illustrative second paragraph.** The example case in an email is a suggestion, not a fact about the product. Read it before sending.
- **Assumed criteria can be odd** when no targeting is given, such as "Has a dedicated QA team". They are labelled and never block.
- **No accounts.** History belongs to one browser and is deleted after 24 hours.

## Not tested
Real phones and tablets, real Safari, screen readers, and high traffic. WebKit and phone sizes were emulated.

- An imported list is researched one prospect at a time, and only while the tab stays open. Five at most start together, within the daily limit of 8 per visitor and 20 for everyone.
- Older `.xls` files aren't read. Only the first sheet of an `.xlsx` file is used.
