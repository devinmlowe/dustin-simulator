[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# The Inbox

Dustin's email, as story. The monitor in his office shows the unread count: it starts at 247, reading one takes it down by one, and leaving the room puts it up by 20 to 150. How the inbox works for a player: [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md).

Source: `STORY_MAIL`, `EMAILS` and `INBOX` in `src/data/missions.js`; `src/game/office.js`.

## Reading order

The very first email Dustin ever reads is junk: Marge's "Per my last email (see attached email)". After that, each email read is the first of these that applies:

1. an errand step that ends at the computer (the second step of *Wrong Dustin*);
2. email from the dogs, if they are waiting for him (see [The Dog Situation](The-Dog-Situation.md));
3. the next **story mail** that has arrived (in the order below, each once its act has opened);
4. **errand mail** for an errand that is available and not yet started;
5. **junk**, shuffled, which costs (or now and then restores) a little patience.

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

The last competing card is always available: "There are {n} unread emails." See [Endings](../Endings.md).

## Planned / ideas

Designed, not built: email becomes the day's backlog. See [the inbox](../../Mechanics/Design-Notes/Email-and-HR-Inbox.md), [threads and fuses](../../Mechanics/Design-Notes/Email-and-HR-Threads.md) and [sending email](../../Mechanics/Design-Notes/Email-and-HR-Sending.md) in the design notes.

<!-- backlinks:start -->
## Linked from

- [Endings](../Endings.md)
- [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md)
- [Gets The Credit](Gets-The-Credit.md)
- [Storylines](Storylines.md)
- [Timeline](../Timeline.md)
- [What Kyle Did](What-Kyle-Did.md)
<!-- backlinks:end -->
