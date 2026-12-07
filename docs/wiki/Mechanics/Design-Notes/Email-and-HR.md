[Home](../../Home.md) › [Mechanics](../Mechanics.md) › [Design Notes](Design-Notes.md)

# Email and HR: overview

**In one paragraph.** Email stops being a rage tax and becomes the day's backlog.
Reading costs rage, answering gives some back, and anything left unanswered
*burns*: it bumps, its sender comes to find Dustin, and then something happens.
Dustin can push back by sending email, but every send plants a reply that comes
back later. HR becomes the day's recurring boss, and what it writes down (the
**record**) decides the ending. This was the agreed design, issue by issue, and
the game now does all but one detail of it.

Status: **built**. Triage (#60), fuses (#61), pre-reads (#62), inbox zero, the
big red key and Out of Office (#63), Compose (#64) and its four emails (#70,
#71, #72, #73), HR as a boss (#57) and HR and the inbox (#58) all ship. How they
work is on [Email System](../Email-System.md) and [HR File System](../HR-File-System.md);
the one piece of the design not built is on [the inbox](Email-and-HR-Inbox.md#still-unbuilt).
Tracking issue: #67.

## The principles

These were settled once and apply everywhere. A design that breaks one of them
should say so.

| Principle | What it means | Where it was settled |
| --- | --- | --- |
| **Reading taxes, replying relieves** | Opening an email costs rage; answering it gives a little back. | #64, applied to #60 |
| **The backlog is the threat** | No single email is dangerous; the pile is. Leaving one is free now and costs an unknown amount later. | #64 |
| **That, not when** | The player can see *that* threads are burning (a red count), never *when* one goes off or *what* it will do. | #64, applied to #61 |
| **State-driven, not dice** | Every "what happens" is decided by the day's state at that moment, never a random roll. Unpredictable to the player, deterministic for the game and the smoke run. | #64 |
| **Dustin pushes back** | Sending is agency: delegate, deflect, or ask. Each send works, and comes back changed. | #64 |
| **Sending begets email** | The cost of a send is the reply thread it plants, not a currency or a cooldown. | #64 |
| **Counts, per day** | Where a send can be abused, a per-day count curdles it (1st and 2nd fine, 3rd and later worse). | #70, #72, #73 |
| **Marks must stick** | The HR file wears off in seconds, so any cost paid in HR marks needs a floor or the record to hold. | #57, #60, #63 |
| **Funny trouble, never a lockout** | Consequences are comic and recoverable. There is still no fail state. | all |
| **Story flags, reset daily** | All day state is a story flag, so a new day and New Game+ start clean. | all |

## The map

How the systems feed each other, as built: [Email System](../Email-System.md#the-map).

## The pieces

| Issue | Title (short) | Kind | Built in | Described on |
| --- | --- | --- | --- | --- |
| #60 | Triage: reply, ignore, or reply all | foundation | `src/game/office.js` | [Email System](../Email-System.md#triage) |
| #61 | Fuses: follow-up, visit, consequence | foundation | `src/game/fuses.js` | [Email System](../Email-System.md#fuses) |
| #62 | Pre-reads: the agenda and the HR pre-read | feature | `src/game/prereads.js` | [Email System](../Email-System.md#pre-reads) |
| #63 | Inbox zero, the big red key, Out of Office | feature | `src/game/office.js` | [Email System](../Email-System.md#inbox-zero-the-big-red-key-the-sign) |
| #64 | Compose: E reads, F sends, sending begets email | foundation | `src/game/outbox.js` | [Email System](../Email-System.md#sending) |
| #70 | Ask Kyle for a favour | send | `OUTBOX` `kyle` | [Email System](../Email-System.md#sending) |
| #71 | Can this be an email? (the meeting) | send | `OUTBOX` `meet` | [Email System](../Email-System.md#sending) |
| #72 | Forward to Other Dustin (he says YES) | send | `OUTBOX` `od` | [Email System](../Email-System.md#sending) |
| #73 | Complain to HR about someone else | send | `OUTBOX` `hr`, `src/game/wanted.js` | [Email System](../Email-System.md#sending), [HR File System](../HR-File-System.md) |
| #57 | HR as a boss: the record, the quiz, the review | foundation | `src/game/wanted.js` | [HR File System](../HR-File-System.md) |
| #58 | Escaping HR costs no email; sitting does | fix | `src/game/wanted.js`, `src/game/office.js` | [Email System](../Email-System.md#hrs-presentation-and-the-inbox) |

The pages that held each piece's design ([inbox](Email-and-HR-Inbox.md),
[threads](Email-and-HR-Threads.md), [sending](Email-and-HR-Sending.md),
[HR](Email-and-HR-HR-Boss.md), [economy](Email-and-HR-Economy.md),
[story](Email-and-HR-Story.md)) now keep only what is left unbuilt.

## The design's proposed order

The order the pieces were planned to be built in, kept as a record of the
design, not as work outstanding: all of it is built. Arrows point from a
blocker to what it unblocked (GitHub's "blocked by" links).

```mermaid
flowchart TD
  I57["#57 HR as a boss"]
  I60["#60 triage"]
  I61["#61 fuses"]
  I62["#62 pre-reads"]
  I58["#58 HR and the inbox"]
  I63["#63 inbox zero, Out of Office"]
  I64["#64 Compose"]
  I70["#70 ask Kyle"]
  I71["#71 the meeting by email"]
  I72["#72 forward to Other Dustin"]
  I73["#73 complain to HR"]

  I60 --> I61
  I57 --> I62
  I60 --> I62
  I61 --> I58
  I60 --> I63
  I61 --> I63
  I60 --> I64
  I61 --> I64
  I64 --> I70
  I64 --> I71
  I64 --> I72
  I70 --> I72
  I64 --> I73
```

## Words used here

| Word | Meaning |
| --- | --- |
| **Important email** | One from #60's `IMPORTANT` list: a request from a named colleague. Only these, and the threads other systems make, are triaged and burn. |
| **Thread** | An important email that is open: ignored, or created by a send. It has a fuse. |
| **Notch, step** | A fuse burns a notch per office exit; a few notches make a step (follow-up, visit, consequence). An act change moves a whole step. |
| **Dark** | A thread archived by the big red key: out of the queue and the count, still burning. |
| **The file** | `save.wanted`, 0-5 marks. Decays. Decides when HR comes. |
| **The record** | `save.hr.record`. Never decays. Decides the ending tier and the performance review. |
| **Floor** | A level the file cannot decay below until the act (or day) ends. |
| **Send** | An email Dustin writes, from Compose (F at the computer). |
| **Reply thread** | The thread a send plants. It arrives on the next office exit. |

<!-- backlinks:start -->
## Linked from

- [Design Notes](Design-Notes.md)
- [Email System](../Email-System.md)
- [Mechanics](../Mechanics.md)
<!-- backlinks:end -->
