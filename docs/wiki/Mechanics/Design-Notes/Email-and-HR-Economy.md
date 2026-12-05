[Home](../../Home.md) › [Mechanics](../Mechanics.md) › [Design Notes](Design-Notes.md) › [Email and HR](Email-and-HR.md)

# The economy: rage, the file, the record

**In one paragraph.** Three quantities move: **rage** (now), the **HR file**
(soon) and the **HR record** (the ending). Rage drains on its own, the file
decays on its own, and the record never does. Every mechanic in the email set
trades between them, usually a little rage or a mark now against an unknown
cost later. This page lists every source and sink, the degenerate strategies
the design considered, what stops each, and the numbers left to tune.

Status: designed, not built. Numbers are starting points, not settled.

## The three clocks that are not clocks

| Quantity | Drains by itself? | How fast | What that means for design |
| --- | --- | --- | --- |
| **Rage** | yes | 1.5/s anywhere quiet, 6/s in the booth, the bar and the break spot | A one-off rage cost can be waited out in about a minute. Rage is never the only price of anything. |
| **The file** | yes | 1 mark / 75 s, starting 10 s after the last trouble; 3x faster in his office | A plain mark paid at his desk is gone in about 35 s: 10 s before it starts to wear off, then 25 s. Costs in marks need a **floor**. |
| **The record** | no | never | The only number that judges the day. |

There is no day clock: the day moves by act. Fuses count **events** (office
exits, act changes), not seconds.

## Rage: sources and sinks

```mermaid
flowchart LR
  subgraph UP["Rage goes up"]
    U1["Opening an email<br/>+3..+9"]
    U2["Reading a pre-read<br/>+8"]
    U3["Answering a visit<br/>+10"]
    U4["HR's drip<br/>+1/s, rising"]
    U5["People talking at him<br/>(as today)"]
  end
  subgraph DOWN["Rage goes down"]
    D1["Replying −4"]
    D2["Hitting Send −10"]
    D3["Reply All −20"]
    D4["Inbox zero → 0<br/>(once per act)"]
    D5["Quiet, coffee<br/>(as today)"]
  end
  UP --> RAGE(["Rage meter<br/>100 = meltdown"])
  DOWN --> RAGE
```

| Change | Amount | Issue |
| --- | --- | --- |
| Open an important email (Reply) | +3..+9 (its `s`) | #60 |
| Answer it | −4 | #60 |
| Reply All | −20 | #60 |
| Read a pre-read | +8 | #62 |
| Hit Send | −10 | #64 |
| Answer a visit in person | +10 | #61 |
| Reach inbox zero | to 0, once per act | #63 |
| HR presentation | +1/s, +0.4/s per slide | #57 |
| A meeting with Sven's line struck | about −13 over the meeting | #62 |

## Unread: sources and sinks

| Change | Amount | Issue |
| --- | --- | --- |
| Leave the office | +20..150 (as today) | built |
| Sit through HR | +12 per slide | #58 |
| A thread's reply-all consequence | +20..40 | #61 |
| Read or answer one | −1 | built, #60 |
| Reply All | −10..30 junk | #60 |
| The big red key | all junk | #63 |
| Out of Office | blocks all inflow until the act changes | #63 |

## The degenerate strategies, and what stops them

Each one was named during design and given a guard. A change that removes a
guard should say what replaces it.

| Degenerate strategy | The guard | Issue |
| --- | --- | --- |
| Reply to everything (once Reply relieves rage) | The choice is on the subject line: Reply pays the read tax first. | #60 |
| Reply All everything and wait the mark out | The mark is held until the act changes (a floor). | #60 |
| Send everything you can | Every send plants a reply thread: sending grows the backlog. | #64 |
| Wait out any rage or cooldown cost | No send costs only rage; the reply thread is the cost. | #64 |
| Ask Kyle for every errand | Half points; 1st fine, 2nd his way, 3rd and later something breaks. | #70 |
| Forward everything in the evening | 1st and 2nd YES; 3rd and later forwarded back a step further on. | #72 |
| Complain every time HR comes | 1st and 2nd divert; 3rd and later is a mediation. | #73 |
| Make the meeting an email to skip Marge's story | It never sets `metSat`. | #71 |
| Archive, reach zero, calm down, repeat | The calm and +500 come once per act. | #63 |
| Archive away the burning threads | They go dark, not away: still burning, with no warning left. | #63 |
| Hang Out of Office every trip | +1 then +2 marks, each held to the act's end; fuses keep burning. | #63 |
| Escape every presentation | Escaping keeps the record as it is; only sitting lowers it. | #57 |
| Sit through every presentation | Each visit takes less off and runs longer and faster. | #57 |
| Wait in the office before calling places | The ending reads the record, which never decays. | #57 |
| Ignore everything | Threads run to consequences: HR marks, Other Dustin's credit, reply-all floods. | #61 |

## Who wins a trade: sit or escape?

| | Sit through it | Escape it |
| --- | --- | --- |
| Rage | the drip, and the meltdown risk | none |
| The file | −3, −2, −1 | set to 3 (as today) |
| **The record** | **−1.5, −1, −0.5** | **unchanged** |
| Email (#58) | +12 per slide, a fuse notch | none |
| Better when | early in the day, a first visit | later, a third visit |

## Numbers to tune

| Number | Starting point | Issue |
| --- | --- | --- |
| Reply relief | −4 | #60 |
| Reply All | −20 rage, 10-30 junk, +1 held mark | #60 |
| Notches per step | 1-3 per email, default 2 | #61 |
| Answering a visit | +10 | #61 |
| A thread's reply-all | +20..40 unread | #61 |
| Pre-read | +8 | #62 |
| Inbox zero | +500, rage to 0, once per act | #63 |
| Out of Office | +1, then +2, held to the act's end | #63 |
| Send relief | −10 | #64 |
| Kyle's pay | half the errand's points | #70 |
| Snowball | 300 unread to start, at most 3 threads | #71 |
| Complaint | the file to 3; owning up +1 | #73 |
| Record tiers | good < 2 ≤ neutral < 5 ≤ bad | #57 |
| Record for sitting | −1.5, −1, −0.5 | #57 |
| HR drip | +1/s, +0.4/s per slide | #57 |
| Quiz window | about 4 s | #57 |
| Sitting's email | +12 per slide | #58 |

<!-- backlinks:start -->
## Linked from

- [Design Notes](Design-Notes.md)
- [HR File System](../HR-File-System.md)
<!-- backlinks:end -->
