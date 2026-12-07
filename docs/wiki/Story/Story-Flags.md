[Home](../Home.md) › [Story](Story.md)

# Story Flags

Everything the game records about the day's story, for checking a page against the code. Day flags live in `save.story.flags` and are cleared by a new day (see [The Loop](The-Loop.md)). Set and read with `story.set()`, `story.get()` and `story.has()` in `src/game/story.js`. How the engine works: [Story Engine](../Mechanics/Story-Engine.md).

<details>
<summary>Spoiler: day flags</summary>

| Flag | Values | Set by | Meaning | Read by |
| --- | --- | --- | --- | --- |
| `kyleLine` | 1 | `threads.lineFor` | Kyle has said his hint line | `threads.lineFor` |
| `kyleHint` | 1 | Kyle's hint line; the `unsend` email; `threads.init` on a later day if the notebook has the hint | Dustin has reason to wonder | `kyleStep`, ending (apple fog) |
| `fog` | `fixed` \| `covered` \| `left` | `threads.setFog`; `kyleTold` sets `left` if unset | What was done about the fog machine | Kyle's thread, ghost light, ending, THANKS, `newDay` (→ `last.fog`) |
| `kyleTold` | `1` \| `later` | Kyle's evening scene | Kyle has owned up, or was told "not now" | `kyleStep`, BRIEF, ghost light |
| `metSat` | 1 | the production meeting, sat through | A meeting sat through to the end | `report` errand |
| `walkout` | 1 (cleared by `metSat`) | the production meeting, walked out of; or the meeting by email left unread (`meetMail` `walk`) | Dustin walked out | Marge's gap line, ending |
| `margeGap` | 1 | `threads.lineFor` | Marge has mentioned the gap | `threads.lineFor` |
| `recorded` | 1 | `wanted.note` | Something has gone on the record today, and the toast has said so | `wanted.note` |
| `review` | `sat` \| `writeup` \| `conga` \| `blackout` \| `dogs` \| `swat` | the performance review, however it ended | There has been a review today, and how it went | `wanted.reviewDue`, ending (the card for how he left) |
| `verdict` | `good` \| `neutral` \| `bad` | the performance review | The ending tier the review settled on | `wanted.endTier` (ending, Pat in row A) |
| `report` | `good` \| `neutral` \| `bad` | reading page 94 | What page 94 said (the record's tier); can be revised upwards | Marge's thank-you, ending, BRIEF |
| `louM`, `louA` | 1 | `threads.lineFor` | Lou's morning and afternoon lines said | Lou's thread; `comp` errand needs `louA` |
| `louWear` | 1 | `threads.lineFor` | Lou's "what do I wear" line said | `threads.lineFor` |
| `ghostFirst` | 1 | `threads.ghostSay` | The ghost light has said its first line | `ghostSay` |
| `ghostAsked` | 0–3 | `threads.ghostSay` | How many of the three it has asked for | `ghostStep` |
| `ghost` | 0–3 | `threads.ghostDid` | How many of the three are done | `ghostStep`, thanks |
| `casino` | `house` \| `theatre` | `divaAnswered` (dialogue.js) | How the casino argument came out | casino.js, ending, BRIEF, `newDay` (→ `last.casino`) |
| `foldAct` | 0–2 | `divaAnswered` | The act in which Dustin folded | `casino.town()` |
| `divaStage` | 0–3 | `divaAnswered` | How many of her three conversations are answered | `divaPending` |
| `cas-{id}` | 1 | `casino.lineFor` | That person has said their casino line | `casino.lineFor` |
| `show` | number of cues \| `skipped` | `show.finish()` (show.js); `callPlaces()` (main.js) when he goes straight to the bows | How many cues Dustin called on time, or that he skipped the show | ending (the show card), `report.js` |
| `od1`, `od2`, `od3` | 1 | `threads.lineFor` | Other Dustin's afternoon and evening lines said | `threads.lineFor` |
| `again-{id}` | 1 | `threads.lineFor` | That person's "again" line said today (Lou, Marge, Kyle) | `threads.lineFor` |
| `imp:{id}` | `open`, `replied`, `all`, `met`, `od`, `hr`, `everyone`, `spent`, `fwd`, `read`, `closed` | `office.triage`, `fuses`, `outbox.turn` | An email that wants an answer: seen and ignored (burning), replied to, replied all, answered in person, answered by Other Dustin, gone to HR, replied all by its sender, ended by a consequence of its own, forwarded to Other Dustin, a thread to read read to the end (the meeting by email), or closed by another system | `office.check` (the queue), the monitor, `office.lineFor`, `fuses`, `BRIEF`, ending |
| `fuse:{id}` | `{ step, notch, mail }` | `fuses` | How far along an ignored email is: the step (0 to 2), the notches burnt in it, and, for a thread made during the day, what it is | `fuses`, `office.triage` (the follow-up) |
| `odAnswered` | the sender's name | `fuses.spend` | Other Dustin answered an ignored email in the evening; whose was first | `BRIEF` (Other Dustin), ending |
| `sent:{id}` | a number | `outbox.send` | Times that email (`OUTBOX`) has been sent today | Compose (`when`), `outbox.lineFor`, `story.brief`, the email's own rules |
| `kyleAsk` | a number | `OUTBOX` (`kyle`: `send`) | Times Dustin has asked Kyle for a favour today | The outcome of the next ask, Kyle's ending cards |
| `kyleOut` | `fine`, `way`, `broke` | `OUTBOX` (`kyle`: `send`) | How the latest favour went | Kyle's reply thread, his ending cards |
| `meetMail` | `sent`, `read`, `other`, `snow`, `walk` | `OUTBOX` (`meet`) | He asked Marge for the production meeting to be an email: on its way or unread; read to the end; or how its fuse ran out (Other Dustin read it, the reply-all snowball, a walkout) | Compose (`when`), Marge's line, the snowball, its ending cards |
| `universe` | `answered` | `OUTBOX` (`universe`: the reply's `answered`) | Dustin sent "Re: the universe" and answered Marge's reply (at his desk, to everybody or to her face) | The production meeting's eighth item (`startMeeting`, dialogue.js), and the meeting by email's eighth email |
| `meetLen` | a number | `OUTBOX` (`meet`: `read`, `fuse`) | How many emails the meeting by email was when it was read (seven, or eight with the universe) | Its ending cards |
| `meetSnow` | a number (up to 3) | `OUTBOX` (`meet`: `exit`) | Reply-alls the snowball has sent so far (threads `imp:meet:all:{n}`) | The snowball's cap |
| `odFwd` | a number | `OUTBOX` (`od`: `send`) | Times Dustin has forwarded a burning thread to Other Dustin today | Whether the next forward gets a YES (the first two) or comes back (the third on) |
| `odYes:{key}` | `thread`, `card`, `undone` | `OUTBOX` (`od`: `send`), `outbox.settle` | What Other Dustin said YES to, by sender (`director`, `board`, `marge`, `steve`, or `parade` for anybody else): coming back as a thread (`odyes:{key}:{n}`), happened, or walked back | Its ending card (`card`) |
| `odYesQ` | `[{ act, def }]` | `OUTBOX` (`od`: `send`) | YES threads waiting for the next act to open | `outbox.opened` |
| `hrLast` | an id | `G.hooks.heard` (rules.js), the dogs' loud lines (dogs.js) | The last one whose line cost Dustin patience today (never an HR rep; Lou never does) | `wanted.victim`: who a complaint names |
| `hrComplain` | a number | `OUTBOX` (`hr`: `send`) | Complaints to HR today | Diverted (the first two) or a mediation (the third on) |
| `hrNamed:{key}` | `stands`, `owned`, `told` | `OUTBOX` (`hr`) | He named them to HR (`key` is their id, or `dogs` for any dog): it stands, he owned up (replied to their thread), or they told everybody (the thread ran out) | `story.thank` (refused for them while `stands` or `told`) |
| `hrWho` | `{ id, key, name }` | `OUTBOX` (`hr`: `send`) | The latest one he named | Compose's reply thread, their line, `BRIEF` |
| `hrShun` | an act number | `OUTBOX` (`hr`: the reply's fuse) | Everybody knows he complained: in this act nobody walks over to talk to him | `wanted.shunned`, `NPC.canNotice` |
| `hrTold` | a name | `OUTBOX` (`hr`: the reply's fuse) | The latest one who told everybody | ending |
| `kyleSeed` | 1 | `evidence.lineFor` (evidence.js) | Kyle's poem has been offered (day 1, in the morning, until THE THEORY is open) | `evidence.lineFor` |
| `th:{id}` | 1 | `evidence.lineFor` | That person has said their line about the theory today (Kyle, Lou, Marge, the headliner, Other Dustin; stage 2 on) | `evidence.lineFor` |
| `kyleWall` | `due`, `said` | `evidence.kyleWall` (Kyle through a wall, while THE THEORY is open) | Kyle has come through a wall today: `due` until he says "Did you see that? I didn't." | `evidence.lineFor` |
| `rebilled` | a surname | `rebill.swap` (rebill.js) | The marquee's headliner has changed today (stage 3, in and out of the theatre): her new name. Once a day | `rebill.update` |
| `kyleString`, `hrWall` | 1 | `evidence.lineFor`, `evidence.hrWall` | Kyle has asked "Am I the string?"; HR has said "We'll come back to the wall." | the same |
| `hrMediated` | 1 | `OUTBOX` (`hr`: `send`) | A complaint today was a mediation | ending |
| `page:{id}` | a number | `outbox.turn` | Emails read so far in a thread to read (the meeting by email: `re:meet:1`) | `outbox.page`, `office.page` |
| `told:{id}` | a number | `outbox.lineFor` | How many of those sends its recipient has brought up in person | `outbox.lineFor` |
| `outQ` | a list of threads | `outbox.send` | Replies to what he has sent, on their way: they arrive (as `imp:re:{id}:{n}`) the next time leaving the office brings email | `outbox.deliver` (from `office.update`) |
| `said:{id}` | 1 | `office.lineFor` | Its sender has mentioned it in person | `office.lineFor` |
| `hrPass` | 1, or 2 once he has been told | `wanted.end` | An HR scene has ended: the next walk out of his office brings no email and burns nothing | `office.update` (which clears it) |
| `dark:{id}` | 1 | `fuses.darken` (the big red key) | An email that wants an answer was archived unanswered: it burns on, out of the queue and off the monitor, and skips its follow-up | `fuses.burning`, `fuses.dark`, `fuses.step` |
| `zero` | `true`, or a number | `office.zero` | He reached inbox zero today: honestly, or with that many dark threads still burning | ending |
| `zeroAct` | the act, plus one | `office.zero` | The act whose calm and +500 for inbox zero he has had | `office.zero` |
| `ooo` | 1 (cleared when the sign comes down: by hand, or when the act changes) | `office.sign` | The Out of Office sign is on his door: no email arrives | `office.update`, `office.arrive`, `fuses.create`, `wanted.mail` |
| `oooHeld` | `{ junk, mail }` | `office.arrive`, `office.keep` | What is waiting behind the sign: how much junk, and the threads made meanwhile | `office.signDown` |
| `oooUses` | a number | `office.sign` | Times he has hung the sign today: the second costs two marks | `office.sign` |
| `agenda` | `read`, `skipped` or `gone`; not set while it waits (from act 1) | `office.preread`, `prereads.meeting` | Marge's pre-read for the production meeting: read (the next meeting loses Sven's line), skipped, or gone because a meeting has started | `prereads.waiting`, `prereads.meeting` (from `startMeeting`) |
| `hrPre` | `wait` or `read` (cleared when a presentation starts, or when it is skipped) | `prereads.fileReached` (the file rising to 3 marks), `office.preread` | HR's pre-read: waiting in the queue, or read and not yet used (the next presentation's quizzes star the right answer) | `prereads.waiting`, `prereads.presentation` (from `wanted.begin`) |
| `allFloor` | a number (cleared when the act changes) | `wanted.hold` (Reply All, the Out of Office sign) | Marks held on the HR file: it cannot go below this, up to 3 counted together with the day's write-ups | `wanted.level` |

</details>

<details>
<summary>Spoiler: other story state</summary>

| Where | What |
| --- | --- |
| `save.story.act` | The act: 0 morning, 1 afternoon, 2 evening |
| `save.story.thanks` | Today's thank-yous: `kyle`, `marge`, `lou`, `ghost`, `dogs` |
| `save.story.seen` | Everyone who has ever said thank you, on any day |
| `save.story.seenDone` | The *Seen* ending has been had |
| `save.story.last` | Yesterday: `{ fog, casino, night, stop, theory }` (`theory`: how the presentation ended, for the ghost light) |
| `save.story.early` | Jobs done before their act opened |
| `save.story.mail` | Story emails read today |
<<<<<<< HEAD
| `save.story.theory` | [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md): `open` (1 once THE THEORY has been opened), `first` (its first line), `stage`, how far the theory has got (0 to 4, from the evidence: 2, 4 and 6 pieces), `evidence` (the pieces found, in order), `script` (`live` or `reused`), `doors` (doorframes since it opened), `brand` (the publisher's spelling on the last load), `ended` (every ending the presentation has had), all carried over from day to day; `hrSlide` (1 once HR's *Existential Concerns* slide has been in a presentation: after that it comes by chance); `dropped` ("Forget the theory."), `end`, how the presentation ended today (`bit` or `landfill`), and `archived` (Other Dustin said YES to the build server's email today), all cleared by a new day, `narrated`, the endings the Narrator has followed after the show (a list; each gets him once), and `stranger`, set when he has been on, until Marge has mentioned it the next day. Read and written through `story.theory` |
=======
| `save.story.theory` | [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md): `open` (1 once THE THEORY has been opened), `first` (its first line), `stage`, how far the theory has got (0 to 4, from the evidence: 2, 4 and 6 pieces), `evidence` (the pieces found, in order), `script` (`live` or `reused`), `doors` (doorframes since it opened), `brand` (the publisher's spelling on the last load), `marquee` (the headliner's names before and after, for the marquee's line), `ended` (every ending the presentation has had), all carried over from day to day; `dropped` ("Forget the theory.") and `end`, how the presentation ended today (`bit`, `landfill` or `struck`), both cleared by a new day, `narrated`, the endings the Narrator has followed after the show (a list; each gets him once), and `stranger`, set when he has been on, until Marge has mentioned it the next day. Read and written through `story.theory` |
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)
| `save.endings` | How many days have ended |
| `save.notes` | The notebook |
| `save.errands` | Each errand's state (`st`: 0 not started, 1 under way, 2 done; `step`) |
| `save.dogs`, `save.pack`, `save.dogsMet` | The dogs collected; the pack's chapter (`beat`), `done`, `roles` |
| `save.wanted`, `save.hr` | The HR file; visits, sittings, escapes, and `seen` exits; the day's `record`, `writeups` and `today` (visits today) |
| `save.stats.talk_marge` | Times Dustin has talked to Marge (unlocks the blackout exit) |

See [Save Data](../Mechanics/Save-Data.md).

</details>

<!-- backlinks:start -->
## Linked from

- [Data Files](../Mechanics/Data-Files.md)
- [Email System](../Mechanics/Email-System.md)
- [Gets The Credit](Storylines/Gets-The-Credit.md)
- [Mechanics](../Mechanics/Mechanics.md)
- [Story](Story.md)
- [Story Engine](../Mechanics/Story-Engine.md)
- [Storylines](Storylines/Storylines.md)
- [The Casino](Storylines/The-Casino.md)
- [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md)
- [The Dog Situation](Storylines/The-Dog-Situation.md)
- [The HR File](Storylines/The-HR-File.md)
- [The Production Meeting](Storylines/The-Production-Meeting.md)
- [The Quiet One](Storylines/The-Quiet-One.md)
- [Three Small Things](Storylines/Three-Small-Things.md)
- [To The End](Storylines/To-The-End.md)
- [What Kyle Did](Storylines/What-Kyle-Did.md)
<!-- backlinks:end -->
