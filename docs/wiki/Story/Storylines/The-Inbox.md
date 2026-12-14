[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# The Inbox

Dustin's email, as story. The monitor in his office shows the unread count: it starts at 247, reading one takes it down by one, and leaving the room puts it up by 20 to 150. How the inbox works for a player: [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md).

Source: `STORY_MAIL`, `IMPORTANT`, `TRIAGE`, `FUSE`, `ZERO`, `ARCHIVE`, `OOO`, `PREREAD`, `EMAILS` and `INBOX` in `src/data/missions.js`; `OUTBOX` and `SEND` there too; `src/game/office.js`, `src/game/fuses.js`, `src/game/prereads.js` and `src/game/outbox.js`.

## Reading order

The very first email Dustin ever reads is junk: Marge's "Per my last email (see attached email)". After that, each email read is the first of these that applies:

1. an errand step that ends at the computer (the second step of *Wrong Dustin*);
2. email from the dogs, if they are waiting for him (see [The Dog Situation](The-Dog-Situation.md));
3. email that wants an answer and was **ignored**, the furthest along its fuse first (below), each offered once every time he sits down after coming back into the office, and again at once when it becomes a follow-up;
4. the next **story mail** that has arrived (in the order below, each once its act has opened);
5. a **pre-read** that is waiting (below);
6. the next new email that **wants an answer** (below);
7. **errand mail** for an errand that is available and not yet started;
8. **junk**, shuffled, which costs (or now and then restores) a little patience. With no unread email left there is no junk to read: "No new email."

## Email that wants an answer

Eight emails from named colleagues (`IMPORTANT`), arriving by act, and from THE THEORY's stage 3 a ninth, from the build server ([The Cosmic Landfill](The-Cosmic-Landfill.md)). They are the only email with a choice. The sender and subject come up with three choices (keys 1 to 3, or the buttons), before the email is opened:

| Choice | Now | Later |
| --- | --- | --- |
| **Reply** | He opens it (patience pays the read tax, 4 to 9), then answers it (4 back). The email closes, and the sender's answer comes back. | The sender has a line about it the next time Dustin meets them. Counts toward the "answered every email" ending card. |
| **Ignore** | Free. Nothing is read; the unread count does not move. Walking away from the choice is the same thing. | It is first in line the next time he sits down after leaving the office. |
| **Reply All** | Without opening it: 20 patience back, the email closes, and 10 to 30 junk emails go with it. "Everyone saw it." | One mark on the [HR file](The-HR-File.md) that cannot wear off until the act changes. The sender's line in person is about the reply all. Does **not** count toward the "answered every email" card: the email is closed, not answered. |

The monitor shows, in red under the unread count, how many are **burning**: every one he has been offered and has not answered (below). Email he has not yet seen is not counted. A Reply takes an email off the count, and so does a Reply All (closed, though not answered). Ignoring one leaves it there. Story mail, errand mail and junk are still one press each. Nobody says thank you for a reply: thank-yous stay with the five stories.

The first Reply All earns the achievement *Reply All*. The numbers are `TRIAGE` in `src/data/missions.js`.

## Ignored email burns

An email that wants an answer and has been offered and ignored is a **thread**, and it burns. There is no clock, so it burns on what Dustin does:

- each time he **walks out of his office**, one notch on every burning thread;
- each time an **act opens**, a whole step on every burning thread;
- each time he **sits through an HR presentation** (or is written up in one), one notch on every burning thread when it ends.

**HR's presentation and the inbox.** The presentation is in his office, so leaving it is not leaving his email. Walking out of the room while HR has him (any of the renegade exits), and the first walk out of the office after the scene has ended, bring no email and burn nothing: "You left the training. Your inbox did not notice. Your inbox is the only one." Sitting through it is what costs: 12 more unread on every slide (`INBOX.slide`; an extra slide for a wrong answer costs too, and so does the performance review), shown on a badge in the slide's corner (`INBOX 247 → 259`) because the monitor is behind his chair, and then the notch above. With the flag `ooo` set (the Out of Office sign, below) the slides bring no email; the notch still burns.

Each email has its own notches to a step (`fuse`: 1 to 3, 2 if it does not say). Marge's are long, the board's and Bartholomew's last one are short. The number is shown nowhere. The monitor says how many threads are burning, never how far along one is or what it will do.

| Step | What happens | What he can do |
| --- | --- | --- |
| **1. Follow-up** | The thread is at the front of the queue as a follow-up, in its sender's words, over the original subject. The one warning. | The same three choices as the original. |
| **2. Visit** | Unannounced, the sender walks over and finds him, wherever he is, and says one line about the email. The visit waits while they cannot reach him (a conversation, the production meeting, HR, a meltdown, the map open, or they are busy or on the floor). The fuse does not. | **Answer it** there: the thread closes, for 10 patience. It counts as answered. **Brush them off** (or walk away): on to the consequence, as soon as they have gone. |
| **3. Consequence** | Unannounced, when he brushes the sender off, or after another step's notches (or an act opening) if they never reached him. The thread closes. | Nothing. |

A Reply (or Reply All) at the computer closes a thread at any step.

The consequence is the first of these that holds. It follows from the state of the day, never from chance:

| When | What happens |
| --- | --- |
| The evening (act 2) | **Other Dustin answers it.** The sender thanks the technical director: a toast, their next line in person, and one ending card however many he answered. |
| The sender is Marge or Mrs. Pennington-Voss | **A complaint to HR:** one mark on the [HR file](The-HR-File.md), and on the record. |
| Otherwise | **The sender replies all:** 20 to 40 more unread, and a new thread from them, `Re: {subject} (adding everyone)`, burning from the start. |

Other parts of the game can make a thread of their own, with its own consequence, and close, step or list threads (`fuses.create`, `close`, `step`, `burning` in `src/game/fuses.js`). Sending email does (below). The numbers and the shared lines are `FUSE` in `src/data/missions.js`. All of it is the day's flags (`imp:{id}`, `fuse:{id}`), so it is gone the next morning.

## Inbox zero

Zero is no unread email, none of the day's own email (story or errand) still waiting to come up, no email that wants an answer still to be offered, and nothing burning that he can see. It lasts until he steps out of his office.

| | |
| --- | --- |
| **The moment** | The monitor flashes, and Dustin says "Zero." and then "I am going to stand here." **Once an act:** his patience meter goes back to nothing, and +500. **Once ever:** the achievement *Inbox Zero*. |
| **The flag** | `zero` is set for the day, whether or not it lasts: `true`, or the number of dark threads (below) still burning when he got there. |

Two things in the office help him get there. Both are used with E (USE on phones). The numbers and lines are `ZERO`, `ARCHIVE` and `OOO` in `src/data/missions.js`.

### The big red key

On his keyboard, beside the monitor: *Archive everything*.

- **All the junk goes at once.** The unread count drops to the story mail and errand mail still waiting, which stay to be read. No patience either way: nothing was read. "Archived {n} emails. Some of them were probably fine."
- **Everything that wants an answer goes with it**, burning or not yet offered, and goes **dark**: out of the queue and off the monitor's burning count, and still burning. One not yet offered starts burning there. A dark thread never sends its follow-up: its next step is the visit, where Answer still works, and after that the consequence. The monitor reads nothing burning, and it is lying.

### The sign on his door

On the outside of his office door, on the dressing-room side: *Hang the sign: OUT*, and E again to take it down. It comes down by itself when the act changes.

- **While it is up, leaving the office brings no email.** What would have arrived is held (the junk, a sender's reply-all pile, and any new thread), and all of it arrives at once when the sign comes down. HR's slides bring none either.
- **Fuses keep burning.** A walk out of the office still burns a notch on everything ignored.
- **HR notices.** One mark on the [HR file](The-HR-File.md) that cannot wear off until the act changes; two marks the second time (and any later time) in a day. "Out of Office. HR has read the sign. HR reads every sign."

All of it is the day's flags (`zero`, `zeroAct`, `ooo`, `oooHeld`, `oooUses`, `dark:{id}`), so it is gone the next morning.

<details>
<summary>Spoiler: the emails that want an answer</summary>

| Act | From | Subject | Read tax |
| --- | --- | --- | --- |
| Morning | Steve (Rentals) | Can you sign for the truck. It is your truck. | 5 |
| Morning | Bartholomew | A quick favour (not quick) (not a favour) | 7 |
| Morning | Marge | Your availability today (please reply) (please) | 5 |
| Afternoon | Mrs. Pennington-Voss | Please justify the lights. Each one. | 9 |
| Afternoon | Chadwick | My light. Specifically, more of it. | 6 |
| Afternoon | Kyle | can i borrow the big ladder (asking first this time) | 4 |
| Evening | Marge | The house is open. Confirm you are aware the house is open. | 5 |
| Evening | Bartholomew | One small change before curtain | 8 |

</details>

## Pre-reads

A pre-read is email that helps with a set piece coming up, if Dustin reads it before the set piece starts (`PREREAD`, `src/game/prereads.js`). It comes up as a sender and a subject tagged `PRE-READ:`, with two choices:

| Choice | What it does |
| --- | --- |
| **Read** | 8 patience, and the help. It counts as an email read. "Read. Somebody will be surprised." |
| **Skip** | Free, and it is gone. "Nobody will know. That is the point of a pre-read." |

Walking away from the choice decides nothing: it is still next. A pre-read is not a request: it has no fuse, wants no reply and is never in the burning count. It does not wait either: left unread when its scene starts, it quietly leaves the queue. While one is waiting it is not inbox zero, and the big red key leaves it where it is.

| Pre-read | Arrives | Read, it | Gone when |
| --- | --- | --- | --- |
| **The agenda**, from Marge: "PRE-READ: Agenda, production meeting (please read) (nobody reads it)" | When act 1 opens, once a day. | Strikes Sven's line from the next [production meeting](The-Production-Meeting.md): six lines, not seven. | A production meeting starts. |
| **What to expect**, from HR: "PRE-READ: Professionalism: what to expect (mandatory) (optional)" | Each time the [HR file](The-HR-File.md) rises to 3 marks, one at a time: none while one is waiting or has been read and not yet used. | Stars the right answer on every quiz of the next presentation (or the performance review), and only that one. | The next presentation or review starts. |

## Story mail

<details>
<summary>Spoiler: story mail, in order</summary>

| Act | From | Subject | Story effect |
| --- | --- | --- | --- |
| Morning | Marge | Places in five (sent 9:02 AM) | — |
| Morning | Kyle | how do i unsend the fog machine | Sets `kyleHint`; notebook entry. See [What Kyle Did](What-Kyle-Did.md). |
| Morning | Other Dustin | Re: load-in (I told them YES) | [Gets The Credit](Gets-The-Credit.md) |
| Morning | Bartholomew | a thought I had (2 of 31): what if the set were further away | — |
| Afternoon | Marge | Places in five (sent 2:02 PM) (supersedes all previous fives) | — |
| Afternoon | Other Dustin | Re: tech notes (I gave notes! they were compliments) | [Gets The Credit](Gets-The-Credit.md) |
| Afternoon | Mrs. Pennington-Voss | I am told there is a "tech". How much is it and can we return it | — |
| Afternoon | Other Dustin | Fwd: they want "the TD" at half hour. is that us | [Gets The Credit](Gets-The-Credit.md) |
| Evening | Marge | Places in five (this one is real) (see previous) | — |
| Evening | Other Dustin | they gave me a HEADSET (no text. attached: a photo of his own ear) | [Gets The Credit](Gets-The-Credit.md) |
| Evening | Bartholomew | a thought I had (31 of 31): never mind | — |

</details>

## Errand mail

<details>
<summary>Spoiler: emails that start errands</summary>

| From | Subject | Errand |
| --- | --- | --- |
| Steve (Rentals) | FORM 12-B: overdue since before you rented it | Sign Here |
| Steve (Rentals) | FORM 12-C: to confirm receipt of FORM 12-B | Sign Here (Again) |
| Marge | Rehearsal report #213 (FINAL) (final 2) (it is about you) | To The End |
| Mrs. Pennington-Voss | The house is too cold. Also too warm. | Climate Control |
| Other Dustin | Re: Re: your dentist (I went again) | Wrong Dustin |

See [Errand Catalogue](Errand-Catalogue.md).

</details>

## Sending

At the computer E reads and F sends (SHOVE on a phone), even while he is holding something: nothing is thrown. F opens **Compose**, a numbered list of the email that can be sent right now, each as who it goes to and its subject, and a way out. With nothing to send it says so: "Nothing to send. For once, nobody needs anything from you that you could ask for." While something can be sent, the prompt at the computer reads "E read · F send". While HR has him in his office, F is still a shove.

| Step | What happens |
| --- | --- |
| **Send** | 10 patience back, a sound, a toast in his voice, and whatever that email does. The first one is the achievement **Per My Last Email**. |
| **The reply** | Every send is answered. The reply is an email that wants an answer, from whoever he wrote to. It is not in the inbox when he sends: it arrives the next time leaving the office brings email (behind the sign, if the sign is up), and its fuse starts then. |
| **Answering it** | It comes up first in the queue, with the usual three choices. Reply closes it, and leaves him a little better off. |
| **Leaving it** | It burns like any other: a follow-up, the sender in person, and then that email's own consequence, read from the day as it stands at that moment. Never a roll. |
| **In person** | The one he wrote to has a line about it the next time they meet, once for each send, and it is in what they are told about the day when they improvise. |

There is no limit on sending and nothing to wait out: the reply is the cost. The emails are a list, `OUTBOX` in `src/data/missions.js` (when each can be sent, what it does, its reply, its line, its ending cards), and the loop is `src/game/outbox.js`. All four of the emails designed ([sending email](../../Mechanics/Design-Notes/Email-and-HR-Sending.md)) are built, listed in Compose in this order: a favour to Kyle, "Can this be an email?" to Marge, "Fwd:" to Other Dustin, and a complaint to HR. What was sent today is the day's flags (`sent:{id}`, `told:{id}`, `outQ`), so it is gone the next morning.

**A favour, to Kyle**, listed while an errand is going that is not a thank-you (`report`, `comp`). Kyle finishes the errand (`errands.finish`): done, for everything that counts errands, for half its points. The day's first ask goes fine, the second his way, the third and later broke, each one step better once `fog` is `fixed` or `covered` (`kyleAsk`, `kyleOut`). His reply says which. Left to its fuse, a fine or his-way reply ends with Kyle's visit and nothing more; a broke one follows the usual rule, and has an ending card.

**"Can this be an email?", to Marge**, is listed while the `meeting` job is open and he has not asked today (`meetMail` not set). Marge agrees ("It can. Tentatively."), and [the production meeting](The-Production-Meeting.md) arrives as its reply: one thread of seven emails (eight with THE THEORY's item eight: [The Cosmic Landfill](The-Cosmic-Landfill.md)), one for each line of `MEETING` from whoever says it ("Re: Production meeting (by email) (2 of 7)"), on one fuse. It is a thread to read, not one to answer (`pages` on the reply; `page:{id}` counts the ones read): while it burns where he can see it, each E at the computer reads the next, ahead of everything else, for 6 patience and with no choice to make. Its follow-up comes as a toast with the next one read, and Marge's visit is as any thread's.

| | What happens | `meetMail` |
| --- | --- | --- |
| **Read all seven** | The `meeting` job is done, for its points. `metSat` is not set: Marge "logs attendance by email in italics", so her report still wants a meeting sat through, which he can still do. Marge, the next time they meet: "Your attendance has been logged. In italics. Italics are not a status." | `read` |
| **Fuse runs out, act 2 or later** | Other Dustin reads it. The job is ticked by him ("Survive the production meeting ☑ (by Other Dustin)"), with no points for Dustin. | `other` |
| **Fuse runs out, 300 or more unread** | The snowball: each walk out of the office that brings email also brings one reply all from somebody at the table (Bartholomew, Sven, Mrs. Pennington-Voss), an ordinary email that wants an answer. Three at most (`meetSnow`). | `snow` |
| **Fuse runs out, otherwise** | It counts as walking out of the meeting: `walkout` is set. | `walk` |

If he has sat through a real meeting before the fuse runs out, nothing happens. Answering Marge in person when she comes about it closes the thread like any other, with the meeting unread and the job as it was.

**"Fwd:", to Other Dustin**, is listed while anything is burning where he can see it. He gets all of Dustin's email anyway, and he says yes to everything. Compose names the most urgent burning thread (the one furthest along its fuse: he does not pick), "Fwd: {its subject}". The first two forwards of the day close that thread (`imp:{id}` is `fwd`) and Other Dustin replies YES to its sender ("Other Dustin replied YES before it arrived."). What he agreed to depends on who sent it (`odYes:{key}`):

| Sender | He agreed to | The thread next act |
| --- | --- | --- |
| Bartholomew | restarting the design process | "Re: the new design (your colleague LOVED it)" |
| Mrs. Pennington-Voss | all of it for half | "Re: the budget (halved, as agreed by you)" |
| Marge | a follow-up meeting | "Follow-up re: follow-up (accepted on your behalf)" |
| Steve (Rentals) | nine hazers, no returns | "DELIVERY: hazers (9) (no returns) (per your YES)" |
| anybody else | a parade | "Re: the parade (we're doing a parade!)" |

Forwarded in the morning or afternoon, the YES comes back when the next act opens, as a new burning thread from that sender. Reply to it (or answer them in person) and it is walked back: no card. Leave it to the end of its fuse and the YES happened: its ending card, on top of what the fuse does anyway (a reply all, HR, or Other Dustin answering it). Forwarded in the evening, there is no next act, and the YES goes straight to the ending. From the third forward of the day on, Other Dustin forwards it back, CC'd to everyone ("I said yes to you too!"): the thread stays burning, one step further along its fuse, and nobody agreed to anything (`odFwd`). The next time they meet: "Dustin! I said yes for us! Everybody was so happy. What did we agree to?"

**"A concern about {name}", to Human Resources**, is listed only while HR is looking for him (four marks, before she reaches him: `wanted.seek`), and only when there is somebody to name: whoever last cost him patience today (`hrLast`). HR reps are never counted, Lou's lines never cost patience, and a dog can be named. He does not pick. Getting to the computer before she gets to him is the point.

The first two complaints of the day turn her round ("HR has changed direction."): the file drops to 3, and the rep walks to the one he named and stands over them with the clipboard for a presentation's length, saying the slides at them. Naming Kyle, Marge or the dogs closes their thank-you for the day (`hrNamed:{key}`). From the third, "HR has noticed a pattern. The pattern is you.": a mediation, the presentation in his office anyway with the one he named sat beside him, nothing off the file after it, and the renegade exits as from any visit.

Either way the one he named writes to him:

| Named | Subject |
| --- | --- |
| Kyle | "HR says I'm a hostile gesture?? is that bad" |
| Marge | "Re: Incident report (filed against me) (by you?)" |
| Bartholomew | "I have been to HR. It was a journey." |
| a dog | "who told the clipboard lady. please advise" |
| Other Dustin | "HR came to see me! I said yes to everything!" |
| anybody else | "Did you send HR to me" |

Answering it (at his desk, to everybody, or to their face) is owning up: a mark on the file, and a thank-you the complaint closed opens again ("You told them. ... Okay. Thank you for telling me you told them."). Left to the end of its fuse, they tell everybody: for the rest of the act nobody walks over to talk to him, as at three marks, and the thank-you stays closed. The next time they meet they have a line about it (Kyle: "HR says I'm a hostile gesture. Is that bad? It sounds bad.").

## Junk

There are 24 junk emails (`EMAILS`), from most of the [Cast](../Cast/Cast.md). A few hint at the story: *Morty (Talent)*: "Lyza LOVES the casino. Do not correct her."; *Marge*: "Rehearsal report #212 (it is about you)"; *Lou*: "Your tab. No rush. Really." (which helps).

## In the ending

The last competing card is always available: "There are {n} unread emails." Five more can be earned: one for answering every email that wanted an answer, one for replying all, one when Other Dustin has answered an ignored email in the evening, and one of two for reaching inbox zero (honestly, or with archived threads still burning). "Answering" means Reply, or answering its sender in person (or, for the meeting by email, reading it to the end), on every such email whose act has opened; one Reply All, one left open or one that ran out, and the card is not earned. The meeting by email brings one of three cards of its own (read to the end, read by Other Dustin, or still going), or the walkout's. Each YES that happened (forwarded to Other Dustin and never walked back) brings its own card, and so does a complaint to HR that the one named told everybody about, and a mediation. A favour asked of Kyle brings a card for how the latest one went, if it went fine or his way (`kyleOut`), and a broke one left to the end of its fuse brings its own. See [Endings](../Endings.md).

## Planned / ideas

Triage (reply, ignore, reply all), ignored email burning down, inbox zero, the big red key and the Out of Office sign are built, as above. So is the loop for sending email (Compose, the reply, its fuse). So are all four emails to send: a favour to Kyle, "Can this be an email?" to Marge, forwarding to Other Dustin, and complaining to HR. See [the inbox](../../Mechanics/Design-Notes/Email-and-HR-Inbox.md), [threads and fuses](../../Mechanics/Design-Notes/Email-and-HR-Threads.md) and [sending email](../../Mechanics/Design-Notes/Email-and-HR-Sending.md) in the design notes.

<!-- backlinks:start -->
## Linked from

- [Data Files](../../Mechanics/Data-Files.md)
- [Email System](../../Mechanics/Email-System.md)
- [Endings](../Endings.md)
- [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md)
- [Gets The Credit](Gets-The-Credit.md)
- [Plot Map](../Plot-Map.md)
- [Sending email](../../Mechanics/Design-Notes/Email-and-HR-Sending.md)
- [Story: lines, flags and ending cards](../../Mechanics/Design-Notes/Email-and-HR-Story.md)
- [Storylines](Storylines.md)
- [Talking to People](../../How-to-Play/Talking-to-People.md)
- [The Dog Situation](The-Dog-Situation.md)
- [The HR File](The-HR-File.md)
- [The inbox: triage, pre-reads, inbox zero](../../Mechanics/Design-Notes/Email-and-HR-Inbox.md)
- [The Production Meeting](The-Production-Meeting.md)
- [Threads and fuses](../../Mechanics/Design-Notes/Email-and-HR-Threads.md)
- [Timeline](../Timeline.md)
- [What Kyle Did](What-Kyle-Did.md)
<!-- backlinks:end -->
