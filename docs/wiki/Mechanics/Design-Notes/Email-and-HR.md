[Home](../../Home.md) › [Mechanics](../Mechanics.md) › [Design Notes](Design-Notes.md)

# Email and HR: overview

**In one paragraph.** Email stops being a rage tax and becomes the day's backlog.
Reading costs rage, answering gives some back, and anything left unanswered
*burns*: it bumps, its sender comes to find Dustin, and then something happens.
Dustin can push back by sending email, but every send plants a reply that comes
back later. HR becomes the day's recurring boss, and what it writes down (the
**record**) decides the ending. Nothing here is built yet: this is the agreed
design, issue by issue.

Status: **designed, not built** (December 2026). Tracking issue: #67.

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

How the systems feed each other. Solid arrows are the main flow; dotted arrows
are what comes back later.

```mermaid
flowchart LR
  subgraph Office["Dustin's office"]
    Q["Inbox queue<br/>(#60)"]
    T["Triage<br/>Reply / Ignore / Reply All<br/>(#60)"]
    PR["Pre-reads<br/>Read / Skip<br/>(#62)"]
    C["Compose (F)<br/>(#64)"]
    KEY["Big red key<br/>archive everything<br/>(#63)"]
    SIGN["Door sign<br/>Out of Office<br/>(#63)"]
  end

  TH["Burning threads<br/>(#61)"]
  V["Visit<br/>answer or brush off<br/>(#61)"]
  CQ["Consequence<br/>(#61, or the send's own)"]
  FILE["HR file<br/>decays<br/>(today + #57)"]
  REC["HR record<br/>never decays<br/>(#57)"]
  HR["HR presentation<br/>the boss<br/>(#57, #58)"]
  END["Ending<br/>tier + cards"]
  RAGE["Rage meter"]

  Q --> T
  Q --> PR
  T -- "Ignore" --> TH
  T -- "Reply" --> RAGE
  T -- "Reply All" --> FILE
  C -. "every send" .-> TH
  KEY -- "threads go dark" --> TH
  SIGN --> FILE
  TH --> V --> CQ
  CQ --> FILE
  CQ --> END
  FILE --> REC
  FILE -- "4 marks: HR looks<br/>5: HR finds him" --> HR
  HR --> REC
  HR -- "sitting burns a notch" --> TH
  REC -- "tier, review" --> END
  PR -.-> HR
```

## The pieces

| Issue | Title (short) | Kind | Page |
| --- | --- | --- | --- |
| #60 | Triage: reply, ignore, or reply all | foundation | [inbox](Email-and-HR-Inbox.md) |
| #61 | Fuses: follow-up, visit, consequence | foundation | [threads](Email-and-HR-Threads.md) |
| #62 | Pre-reads: the agenda and the HR pre-read | feature | [inbox](Email-and-HR-Inbox.md) |
| #63 | Inbox zero, the big red key, Out of Office | feature | [inbox](Email-and-HR-Inbox.md) |
| #64 | Compose: E reads, F sends, sending begets email | foundation | [sending](Email-and-HR-Sending.md) |
| #70 | Ask Kyle for a favour | send | [sending](Email-and-HR-Sending.md) |
| #71 | Can this be an email? (the meeting) | send | [sending](Email-and-HR-Sending.md) |
| #72 | Forward to Other Dustin (he says YES) | send | [sending](Email-and-HR-Sending.md) |
| #73 | Complain to HR about someone else | send | [sending](Email-and-HR-Sending.md), [hr](Email-and-HR-HR-Boss.md) |
| #57 | HR as a boss: the record, the quiz, the review | foundation | [hr](Email-and-HR-HR-Boss.md) |
| #58 | Escaping HR costs no email; sitting does | fix | [hr](Email-and-HR-HR-Boss.md), [threads](Email-and-HR-Threads.md) |

## Build order

Arrows point from a blocker to what it unblocks (GitHub's "blocked by" links
are the source of truth). #57 and #60 can start at once.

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

## Words used on these pages

| Word | Meaning |
| --- | --- |
| **Important email** | One from #60's `IMPORTANT` list: a request from a named colleague. Only these are triaged and burn. |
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
- [Mechanics](../Mechanics.md)
<!-- backlinks:end -->
