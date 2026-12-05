[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# The Inbox

Dustin's email, as story. The monitor in his office shows the unread count: it starts at 247, reading one takes it down by one, and leaving the room puts it up by 20 to 150. How the inbox works for a player: [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md).

Source: `STORY_MAIL`, `IMPORTANT`, `TRIAGE`, `EMAILS` and `INBOX` in `src/data/missions.js`; `src/game/office.js`.

## Reading order

The very first email Dustin ever reads is junk: Marge's "Per my last email (see attached email)". After that, each email read is the first of these that applies:

1. an errand step that ends at the computer (the second step of *Wrong Dustin*);
2. email from the dogs, if they are waiting for him (see [The Dog Situation](The-Dog-Situation.md));
3. email that wants an answer and was **ignored**, oldest first, each offered once every time he sits down after coming back into the office;
4. the next **story mail** that has arrived (in the order below, each once its act has opened);
5. the next new email that **wants an answer** (below);
6. **errand mail** for an errand that is available and not yet started;
7. **junk**, shuffled, which costs (or now and then restores) a little patience.

## Email that wants an answer

Eight emails from named colleagues (`IMPORTANT`), arriving by act. They are the only email with a choice. The sender and subject come up with three choices (keys 1 to 3, or the buttons), before the email is opened:

| Choice | Now | Later |
| --- | --- | --- |
| **Reply** | He opens it (patience pays the read tax, 4 to 9), then answers it (4 back). The email closes, and the sender's answer comes back. | The sender has a line about it the next time Dustin meets them. Counts toward the "answered every email" ending card. |
| **Ignore** | Free. Nothing is read; the unread count does not move. Walking away from the choice is the same thing. | It is first in line the next time he sits down after leaving the office. |
| **Reply All** | Without opening it: 20 patience back, the email closes, and 10 to 30 junk emails go with it. "Everyone saw it." | One mark on the [HR file](The-HR-File.md) that cannot wear off until the act changes. The sender's line in person is about the reply all. Does **not** count toward the "answered every email" card: the email is closed, not answered. |

The monitor shows, in red under the unread count, how many want an answer: every one whose act has opened and that is not closed, including email he has **not yet seen**. A Reply takes an email off the count, and so does a Reply All (closed, though not answered). Ignoring one leaves it there. Story mail, errand mail and junk are still one press each. Nobody says thank you for a reply: thank-yous stay with the five stories.

The first Reply All earns the achievement *Reply All*. The numbers are `TRIAGE` in `src/data/missions.js`.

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

## Junk

There are 24 junk emails (`EMAILS`), from most of the [Cast](../Cast/Cast.md). A few hint at the story: *Morty (Talent)*: "Lyza LOVES the casino. Do not correct her."; *Marge*: "Rehearsal report #212 (it is about you)"; *Lou*: "Your tab. No rush. Really." (which helps).

## In the ending

The last competing card is always available: "There are {n} unread emails." Two more can be earned: one for answering every email that wanted an answer, and one for replying all. "Answering" means Reply, on every such email whose act has opened; one Reply All, or one left open, and the card is not earned. See [Endings](../Endings.md).

## Planned / ideas

Triage (reply, ignore, reply all) is built, as above. The rest is designed, not built: ignored email burning down, pre-reads, inbox zero and sending. See [the inbox](../../Mechanics/Design-Notes/Email-and-HR-Inbox.md), [threads and fuses](../../Mechanics/Design-Notes/Email-and-HR-Threads.md) and [sending email](../../Mechanics/Design-Notes/Email-and-HR-Sending.md) in the design notes.

<!-- backlinks:start -->
## Linked from

- [Data Files](../../Mechanics/Data-Files.md)
- [Endings](../Endings.md)
- [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md)
- [Gets The Credit](Gets-The-Credit.md)
- [Storylines](Storylines.md)
- [The HR File](The-HR-File.md)
- [The inbox: triage, pre-reads, inbox zero](../../Mechanics/Design-Notes/Email-and-HR-Inbox.md)
- [Timeline](../Timeline.md)
- [What Kyle Did](What-Kyle-Did.md)
<!-- backlinks:end -->
