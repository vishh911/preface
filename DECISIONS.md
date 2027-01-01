# Decisions

| Decision | Why | Cost |
|---|---|---|
| Hold when nothing connects to both sides | A generic opener is worse than none | Some prospects end with no draft |
| The model classifies, code decides | The same evidence gives the same tier, and the rule can be read | Less nuance than a free-form score |
| Quotes must match the page text | Stops invented evidence | A true finding can be dropped if its quote doesn't match |
| Account, person and readiness are separate | A strong company can have no reason to write today, and a modest one can | One more panel to read |
| With no targeting, assume criteria from the offer alone | First version described the company being researched, so Tier 1 was nearly automatic. Found in a live run on 1 January 2027 | More Tier 2 and Unknown results |
| At most 3 searches, 5 pages, 5 credits a run | Keeps to free limits and about 10 to 20 seconds | Thin coverage of people with little public work |
| Company pages reused only at the same website, person always checked again | Saves quota without mixing up people or companies with the same name | Some repeat work |
| One stage per request, and one page per request while reading, saved in D1 | Stays near the free plan's 10 ms of processing. Real progress, resume after refresh, no long request | More requests |
| Fall back to the smaller free model at the daily limit | The demo keeps working. The run says so | Weaker judgement on those runs |
| Runs deleted after 24 hours, no accounts | Little personal data kept | No long-term history |
| Seller details saved only on request, on the device | Convenience without storing prospects | Not shared between devices |
| No build step or component library | Small and easy to read | Hand-written rendering |
| Spreadsheet import kept as a working preview | Each prospect still gets their own checks | One prospect at a time, while the tab is open |
| Gmail opens through a plain compose link | No mailbox access is needed, and a person still adds the address and sends | It can't save to your drafts |
| A specific event beats a general remark as the opening | A vague opening won in one live run | The model's own preference is sometimes overruled |
| Common questions are answered by code, not a model | Free, instant and can't invent anything | Only unusual wording reaches the model |
| Half the passages shown to the model are chosen only for the offer | Biographies repeat the name and title, and crowded out the passage that mattered in one live run | Fewer biography passages |
| A quote shortened with dots is accepted only if its pieces are on the page, and the page's own sentence is shown | The exact match dropped true findings | A little more matching work |

## Replaced prototype behaviour
The prototype played a recorded example. Tests for that playback were replaced by tests of real runs through a stand-in server. Replay became a looping illustration on the home page with a small pause icon. Illustrations elsewhere play once and stop. The tests changed with them.
