# Preface frontend handoff

Approved direction: Concept A, Exploded view. Approved on 1 January 2027.
Keep the identity, type, logo, colours, drawing, research stages, evidence links, navigation and both themes. Do not redesign them.

## The one product rule

A finding is used only if it connects to both the person and what the user sells. The drawing, the reasoning and the draft all show this rule.

## Files

| File | What it holds |
|---|---|
| `index.html` | Page shell. Loads the styles and four plain scripts, in order |
| `styles/tokens.css` | Fonts, colours for both themes, type styles. Change these here only |
| `styles/base.css` | Shared pieces: buttons, fields, passages, reasoning, email editor |
| `styles/app.css` | Screens, the drawing, motion, responsive rules |
| `src/data.js` | Recorded sources, findings, research events, drafts, examples |
| `src/core.js` | State, shared pieces, actions, claim links, playback |
| `src/view.js` | The drawing and every screen |
| `src/start.js` | Opening motion, form and drawing sync, saved state, preview routes |
| `assets/fonts` | Familjen Grotesk, two WOFF2 files, with its Open Font License |
| `assets/logo` | Mark for light and dark, and the favicon |
| `scripts/check.mjs` | 493 checks on behaviour, motion, layout and contrast |

There are no runtime dependencies and no build step. Playwright and Prettier are for development only.

## Design tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | #f4f5f7 | #1a1c21 | Page |
| `--sf` | #fff | #23262d | Panels |
| `--ink` | #17181c | #eef0f4 | Text |
| `--mu` | #5d616b | #a5abb8 | Secondary text |
| `--ac` | #c9135a | #ff5c97 | Actions and links |
| `--hot` | #ef1f6d | #ff4a8c | Lines in the drawing, chosen page |
| `--hl` | #ffc9dd | #7d1c44 | Exact passages and linked sentences |
| `--er` | #a63a00 | #ff9d6b | Stops and errors |

Magenta means "chosen" or "act here". Do not use it as decoration.

## How state works

`S` in `src/core.js` is the only state. `render()` draws the whole screen from it. `morph()` then updates the page in place, so focus, typing and transitions survive.

**Opening screen.** The form is the source of truth. `storyOf(S.form)` decides whether the form matches a recorded example. The selected example, the drawing, the hint and the sample sentence all come from that result. Editing a loaded example returns the drawing to neutral. An unknown prospect keeps their own details and never gets a sample.

**Research.** A run holds `step`, an index into a list of events. Every stage, source and sheet position is worked out from events before that index. Live research should add real events to the same list.

**Claim links.** `edit()` tracks the factual sentence as the email changes. If its wording changes, the link to the source is removed until the user restores it.

## Motion

| Name | When | What happens |
|---|---|---|
| `intro` | First visit with no example loaded | Pages drop onto the pins, separate, and settle into the draft. Plays once in under 5 seconds, then rests |
| `flow` | An example is loaded | The name changes, colour runs down both pins, the page that fits both lights up, and a line runs to the email. About 1.7 seconds, then still |
| Research | During a run | Sheets move as each event finishes |

Timings are in `TIMES` in `src/start.js`. On a phone, opening motion waits until the drawing is on screen. With reduced motion on, every screen shows its finished state.

## Preview routes

Add one of these to the address to open a screen directly. They are for review only. Remove `route()` before release.

`#new` `#running` `#khilan` `#shashank` `#conflict` `#ambiguous` `#hold` `#partial` `#failed` `#copyfail` `#history` `#empty` `#reset`

## What to replace in production

1. `src/data.js`: replace with results from live research.
2. `match()` and `storyOf()`: replace with a real research request. Keep the examples as clearly labelled samples.
3. `beat()` and `playOn()`: these are timers. Progress must come from real events.
4. **Pause** and **Skip to result**: sample controls only. A live run probably needs **Stop research**.
5. `initial()`, `mkDraft()` and `dkey()`: these pick recorded drafts. Replace with generated ones.
6. `m` and `c` on a finding hold the two reasoning sentences. Live research must return both for every usable finding.
7. Escape every value from a web page or model. `esc()` already does this for sample text.

## Claude artifact environment

The frontend does not need Claude to run. The same files work inside and outside an artifact.

- The `claude:search` tag in `index.html` is used only by the artifact gallery. It can be deleted.
- Inside an artifact, clipboard access can be refused. The manual copy box covers this.
- Saved state stays in one browser, and the artifact and a local copy do not share it.
- Nothing is missing from the export. Fonts, logo and drawing are all in this folder.

The approved screens are in the separate export `Preface_Design_Canvas.zip`, captured from this code. The earlier three-concept canvas and prototype are not included. They show Concept A before its final changes, so do not build from them.

## Known limits

- **All research is recorded.** Only Khilan Haria and Shashank Kumar at Razorpay have samples, and only with the example offers.
- **The drawing is designed for up to four pages.** Live research may return more. Decide how many to draw and list the rest as text.
- **On a phone the drawing sits below the form**, so some people will not see it at first.
- **Source titles and passages are in English only.** The bundled fonts cover Latin letters only.
- **The reasoning uses "He"** for both sample people. Generated text must not guess pronouns.
- **Saved runs are dropped after 24 hours without use.** This is checked when the page opens. The timer restarts on each use.
- **On a phone, a long subject line is cut off at the edge.** It is a single-line field, so it scrolls while editing. See the Shashank draft.
- **History has no delete or search.**
- **The Khilan passage is an extract.** It starts and ends with an ellipsis, as it does in the sample data.
- **Code style.** Function names in `core.js` are short, and screens are built as HTML strings. Move them to components if you adopt a framework, but keep the markup and class names so the styles still match.

## Not tested

Safari, Firefox, a real phone, a screen reader, and very long names or offers from real users. Checks ran in Chromium with simulated phone sizes.

## Not started

Backend, live search, model calls, accounts, email sending and deployment.
