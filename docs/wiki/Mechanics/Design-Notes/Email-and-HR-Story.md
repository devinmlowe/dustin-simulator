[Home](../../Home.md) › [Mechanics](../Mechanics.md) › [Design Notes](Design-Notes.md) › [Email and HR](Email-and-HR.md)

# Story: lines, flags and ending cards

**In one paragraph.** Every mechanic in the email set says something, remembers
something, and can end up on the ending. People react **in person** the next
time Dustin meets them, through a scripted line keyed on a story flag, so it
works with AI lines off; a `BRIEF` entry keeps improvised lines from
contradicting it. What happened is kept in **story flags**, which reset with the
day. The ending cards compete for the four optional slots like every other card.
Thank-yous stay with the five stories that unlock *Seen*: no email earns one.

Status: designed, not built. All quoted lines are drafts, to be kept in the
house voice (dry, deadpan, specific, short sentences).

## How a reaction reaches the player

```mermaid
flowchart LR
  ACT["Something happens<br/>(a send, a reply, a consequence)"] --> FLAG["story.set(flag)"]
  FLAG --> LINE["Their scripted line,<br/>next time they meet<br/>(threads.lineFor / G.hooks.storyLine)"]
  FLAG --> BRIEF["A BRIEF entry<br/>(what AI improv is told)"]
  FLAG --> CARD["ENDING.lines when(d)<br/>competes for a slot"]
  FLAG --> RESET["Cleared by a new day<br/>and New Game+"]
```

`npc.remember` is not used for any of this: it is AI-only memory, eight lines
long, and not saved.

## Who reacts, and how

| Mechanic | Who | In person (draft) | Issue |
| --- | --- | --- | --- |
| A reply | the sender | their own `line`, e.g. Marge: *"You replied. I have it in writing."* | #60 |
| A Reply All | the sender | a line about the reply-all | #60 |
| A visit | the sender | their line about the email, one beat, two choices | #61 |
| Ask Kyle | Kyle | *"You ASKED me. Me! I'm going to frame the email."* | #70 |
| The meeting by email | Marge | *"Your attendance has been logged. In italics."* | #71 |
| Forward to Other Dustin | Other Dustin | *"I said yes for us! What did we agree to?"* | #72 |
| A complaint | the person named | e.g. Kyle: *"HR says I'm a hostile gesture. Is that bad?"* | #73 |
| The agenda read | Marge, in the meeting | *"Nobody reads the agenda."* | #62 |

## Thank-yous

No email earns a thank-you. Two mechanics can affect one:

| Mechanic | Effect | Issue |
| --- | --- | --- |
| Ask Kyle | Never offered for `report` (Marge's) or `comp` (Lou's): Kyle cannot earn somebody else's thank-you. | #70 |
| The meeting by email | Does not set `metSat`, so Marge's report (and her thank-you) still needs a real meeting. | #71 |
| A complaint naming Kyle, Marge or the dogs | Their thank-you closes for the day, and reopens if he owns up. | #73 |

## Ending cards from the email set

They compete normally (`ENDING.most` = 4 optional slots, highest `pri` first).

| Card (draft, shortened) | When | pri | Issue |
| --- | --- | --- | --- |
| *Dustin answered every email that needed an answer.* | every important email answered | 2 | #60 |
| *Dustin replied all. It has been printed and put up in the green room.* | any Reply All | 3 | #60 |
| *{sender} wrote to the technical director ... The technical director was Other Dustin.* | a thread ran out in the evening | 3 | #61 |
| *Dustin reached inbox zero today. It lasted until he left the room.* | zero, honestly | 2 | #63 |
| *Dustin reached inbox zero today. {n} of them were still burning.* | zero with threads dark | 3 | #63 |
| *Kyle ran an errand for Dustin today. ... on his mom's fridge.* | Kyle, fine | 1 | #70 |
| *Kyle ran an errand his way. It is done. Nobody can say how.* | Kyle, his way | 2 | #70 |
| *Kyle broke something while running an errand for Dustin.* | Kyle broke something, never answered | 3 | #70 |
| *The production meeting happened by email.* | read all 7 | 1 | #71 |
| *Other Dustin attended the production meeting by email.* | the thread ran out in act 2 | 3 | #71 |
| *The production meeting is still going, by email.* | the snowball | 3 | #71 |
| The YES cards (the set redesigned, the lights halved, the hazers, the parade) | a YES that happened | 3 | #72 |
| *Somebody complained to HR about {name} today. Everybody knows who.* | the victim's thread ignored | 3 | #73 |
| *HR held a mediation in Dustin's office.* | a mediation | 3 | #73 |
| A renegade epilogue card, by scenario | escaped the performance review | | #57 |

The tier itself (`TIERS`: good, neutral, bad) reads the **record** (#57), and so
does Marge's page 94.

## Flags

All are story flags (`story.set` / `story.get`), cleared each day.

| Flag | Values | Issue |
| --- | --- | --- |
| `imp:<id>` | `open`, `replied`, `all` | #60 |
| `allFloor` | marks held until the act changes | #60 |
| `fuse:<id>` | `{ step, notch }` | #61 |
| `agenda` | `read`, `skipped`, `gone` | #62 |
| `hrPre` | `read` (cleared when used) | #62 |
| `zero` | `true`, or the number of dark threads | #63 |
| `ooo`, `oooUses` | the sign is up this act; uses today | #63 |
| `dark:<thread>` | archived while burning | #63 |
| `kyleAsk`, `kyleOut` | count today; `fine`, `way`, `broke` | #70 |
| `meetMail` | `sent`, `read`, `other`, `snow`, `walk` | #71 |
| `odFwd`, `odYes:<key>` | count today; `thread`, `card`, `undone` | #72 |
| `hrComplain`, `hrNamed:<id>` | count today; `stands`, `owned`, `told` | #73 |

Outside the flags, #57 adds `save.hr.record` and `save.hr.writeups`, which
reset with the day like the visit count.

<!-- backlinks:start -->
## Linked from

- [Design Notes](Design-Notes.md)
- [Story Engine](../Story-Engine.md)
<!-- backlinks:end -->
