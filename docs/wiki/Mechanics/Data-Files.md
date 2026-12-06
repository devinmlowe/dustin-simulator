[Home](../Home.md) › [Mechanics](Mechanics.md)

# Data Files

> **Placeholder.** This page has not been written yet. The outline below is what it is meant to cover.

The script files a writer edits: cast.js, missions.js, marquee.js.

## Planned contents

- Line format L(text, stupidity, replies)
- CAST, POOLS, DUSTIN, DIVA, CASINO, MEETING
- THREADS, BRIEF, ENDING, TIERS, THANKS, SEEN, HR
- DOGS, DOG_POOLS, PACK
- ERRANDS, STORY_MAIL, IMPORTANT, TRIAGE, FUSE, ZERO, ARCHIVE, OOO, PREREAD, EMAILS, HEARD
- Replacing the in-joke placeholders

## `IMPORTANT`: email that wants an answer

Written so far: this one list. `IMPORTANT` in `src/data/missions.js` is the email with a choice (Reply, Ignore, Reply All); how it plays is on [The Inbox](../Story/Storylines/The-Inbox.md). The entries arrive in the order written, each once its act has opened. One entry:

| Field | Meaning |
| --- | --- |
| `id` | Anything, as long as no two are the same. The day's flags `imp:{id}` and `said:{id}` are named after it (see [Story Flags](../Story/Story-Flags.md)). |
| `act` | The earliest act it arrives in: 0 morning, 1 afternoon, 2 evening. |
| `from` | The sender's name as the email shows it. |
| `who` | The sender's id in `CAST` (`src/data/cast.js`): the person who says `line` or `saw` when Dustin next meets them. |
| `subj` | The subject line. With `from`, it is all the player sees before choosing. |
| `s` | The read tax: the patience that opening it costs, paid on Reply. |
| `back` | The sender's answer to a reply, shown as a toast. |
| `line` | What the sender says the next time Dustin meets them, after a Reply. |
| `saw` | What the sender says then after a Reply All instead. |
| `all` | Dustin's reply all, one line, shown in the toast. |
| `fuse` | Notches per step when ignored (1 to 3; 2 if not given). Never shown. |
| `bump` | The follow-up: what the email says when it comes back, shown over the subject. |
| `visit` | What the sender says when they come to find him about it. |
| `thanks` | What the sender says the next time Dustin meets them, after Other Dustin has answered it. |

The numbers the choices share (patience back, how much junk a Reply All archives, the mark on the HR file) and the choice's text are `TRIAGE`, beside it. What an ignored one does is `FUSE`, after that: the default notches, the cost of answering in person, the junk when a sender replies all, who goes to HR instead, and the lines any thread falls back on when it has none of its own. `ZERO` (the score and the lines for inbox zero), `ARCHIVE` (the big red key) and `OOO` (the sign on his door, and the marks it costs) follow.

## See also

- [Story Engine](Story-Engine.md)
- [Cast](../Story/Cast/Cast.md)

<!-- backlinks:start -->
## Linked from

- [Architecture](Architecture.md)
- [Cast](../Story/Cast/Cast.md)
- [Dustin Simulator Wiki](../Home.md)
- [Mechanics](Mechanics.md)
<!-- backlinks:end -->
