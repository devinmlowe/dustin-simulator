[Home](../Home.md) › [Mechanics](Mechanics.md)

# HR File System

How Human Resources works in code: the file, the record, the presentation as a boss, the renegade exits and the performance review. How it plays, with the lines: [The HR File](../Story/Storylines/The-HR-File.md). How it was designed: [HR as a boss](Design-Notes/Email-and-HR-HR-Boss.md) in the design notes (#57, #58).

Sources: `src/game/wanted.js` (`WANTED`, `RECORD`, `BOSS`, `TROUBLE`, the `wanted` object), `HR` and `TIERS` in `src/data/cast.js`.

## Two numbers

| | **The file** (`save.wanted`) | **The record** (`save.hr.record`) |
| --- | --- | --- |
| What it is | the heat he is under now, 0 to 5 marks | what was written down today |
| Goes up | `wanted.add(n)` with the `TROUBLE` values below, and held marks (`wanted.hold`) | the same amounts, plus 2 for a write-up (`RECORD.writeup`) |
| Goes down | wears off; sitting through a presentation; a rescued stray; a complaint (to 3) | only a rescued stray and sitting through a presentation |
| Decides | when HR comes | the ending tier, and whether there is a performance review |

`TROUBLE`: shove 0.3, shove the law or the entourage 0.45, throw something at somebody 0.3, meltdown 1.5, kick the air handler 0.15, a lunch off the roof 0.5, steal a dog 1, rescue a stray −0.5. Email adds its own (see [Email System](Email-System.md)): a Reply All and the Out of Office sign (held), an escalated thread and owning up to a complaint (+1 each). While a presentation is on, `wanted.add` adds nothing: only held marks, an escalated thread and a write-up still count.

The first thing on the record each day brings a toast (flag `recorded`). A new day clears the file, the record, the write-ups and the visit count (`wanted.newDay`).

## Decay and the floor

The file starts to wear off 10 s after the last trouble (`quietAfter`), at 1 mark per 75 s (`decay`), three times faster in his office (`officeDecay`). It never goes below the **floor**: one mark per write-up today plus the held marks this act (`allFloor`, cleared when an act opens), together at most 3 (`floorMax`), one short of HR coming to look. The record never decays.

| Marks | What follows |
| --- | --- |
| 3 (`quiet`) | Nobody walks over to talk to him (`npc.js`). HR sends a pre-read ([Email System](Email-System.md#pre-reads)). |
| 4 (`lookAt`) | A rep comes looking, from the front door (`updateSeek`). She gives up below 3.5 (`giveUp`). Getting to his computer first lets him complain about somebody else. |
| 5 (`hrAt`), or she reaches him | The presentation (`wanted.begin`). |

After a presentation ends, however it ends, HR does not come back for 120 s (`cooldown`).

## The presentation

He is seated in his office facing the slides; a door is "part of the presentation". The deck is the six `HR.slides`, with `HR.more` slides added on later visits, and a title slide showing the record. From [THE THEORY](../Story/Storylines/The-Cosmic-Landfill.md)'s stage 3 (open, not dropped) `HR.existential` joins `HR.more`, and the first presentation after that has it for certain, before the quiz slide (`theory.hrSlide`); its quiz is its own and takes one of the visit's quiz places (`wanted.deck`). A slide lasts 5 s (`wanted.len` 30 s over six slides).

| Visit today (`save.hr.today`) | Slides | Quizzes | Drip × | Off the file | Off the record |
| --- | --- | --- | --- | --- | --- |
| 1st | 6 | 1 | 1 | 3 | 1.5 |
| 2nd | 7 | 2 | 1.2 | 2 | 1 |
| 3rd and later | 8 | 2 | 1.4 | 1 | 0.5 |
| Performance review | 8 | 3 | 1.4 | 0 | 0 |

- **The drip** (`dripRate`): rage per second = (1 + 0.3 × slide) × the visit's multiplier, from the first slide after the title (slide 0) on, paused while a quiz is up. The ordinary rise and fall of the meter is off while it plays.
- **The quiz:** three answers from `HR.quiz` (ten questions), 4 s to answer (`quizT`), counted from when she has finished asking it (the clock holds while she says the question, `holdMore` s past her estimated time at most); no limit at all with *No time limit on HR quizzes* in Settings (`settings.hrUntimed`). Right: the next slide's drip is a fifth (`slow` 0.2). Wrong or too slow: one more slide (`HR.remedial`). With HR's pre-read read, the right answers are starred.
- **Email:** 12 unread a slide (`INBOX.slide`), none with the sign up, and a notch on every burning thread when it ends sat through or written up. Walking out of it costs no email.
- **Sit through it** (`sat`): the table's amounts off (a mediation takes nothing off the file), +150 score, achievement *Thank You For Your Attention* (`hrsat`).
- **Melt down** (`writeUp`): written up. The file to 5, `save.hr.writeups` +1 (the floor), the record +3.5 (the meltdown's 1.5 and the write-up's 2), one sip fewer in the production meeting on any day with a write-up (`wanted.coffee`), achievement *See Me After* (`writeup`).
- **Shove the presenter** and get out: the renegade exit (below). The file to 3 (`escaped`), the record unchanged, +300 score, achievement *Renegade Exit* (`hresc`).

A complaint to HR (`OUTBOX` `hr`, see [Email System](Email-System.md#sending)) either diverts her to the person named (`wanted.divert`, the 1st and 2nd of the day: the file to at most 3, not a visit) or makes the presentation a mediation with them seated beside him (`wanted.mediate`, 3rd and later: a visit).

## Renegade exits

`eligible()` unlocks them, `pickScenario()` takes the one seen least (`save.hr.seen`, kept across days), first in this order on a tie:

| Exit | Unlocked by |
| --- | --- |
| `conga` | always |
| `blackout` | having talked to Marge (`save.stats.talk_marge`) |
| `dogs` | the pack finished (`save.pack.done`) and at least two dogs |
| `swat` | every other unlocked exit seen at least once |

## Tiers and the performance review

`wanted.tier()` reads the record: under 2 (`RECORD.good`) good, under 5 (`RECORD.bad`) neutral, else bad. Calling places with the record at 2 or more and no review yet today runs the review first (`reviewDue`, `review`, from `src/main.js`): sat through, the ending is one band better; written up, bad; escaped, the record's band and a card for the exit (flags `review`, `verdict`). `wanted.endTier()` is the verdict if there is one, else the tier: it picks the ending's `TIERS` entry, page 94 of Marge's report reads the tier (`threads.readReport`), and a bad ending seats Pat From HR in row A (`src/game/show.js`).

`save.hr` also keeps `visits`, `sat` and `escaped`, which a new day does not clear.

## See also

- [The HR File](../Story/Storylines/The-HR-File.md)
- [Endings](../Story/Endings.md)
- [Email System](Email-System.md)
- [Save Data](Save-Data.md)

<!-- backlinks:start -->
## Linked from

- [Design Notes](Design-Notes/Design-Notes.md)
- [Email and HR: overview](Design-Notes/Email-and-HR.md)
- [Email System](Email-System.md)
- [HR as a boss: the file and the record](Design-Notes/Email-and-HR-HR-Boss.md)
- [Mechanics](Mechanics.md)
- [Patience and Meltdowns](../How-to-Play/Patience-and-Meltdowns.md)
- [The economy: rage, the file, the record](Design-Notes/Email-and-HR-Economy.md)
- [The HR File](../Story/Storylines/The-HR-File.md)
<!-- backlinks:end -->
