[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# The Dog Situation

**Summary (spoiler-free):** The dogs in this town talk. Nobody else has mentioned it. Ask one along and it moves into Dustin's office. Then it tells the others.

| | |
| --- | --- |
| Whose | The [Dogs](../Cast/Dogs.md) |
| Also involves | Dustin's office, the jogger, Aunt Carol, Officer Dunley (the owners), Gravy and the cupcake errand, [The HR File](The-HR-File.md) |
| Spans | Any time (collecting, and the six chapters) → evening (the show) |
| Notebook title | *The Dog Situation* |
| Thank-you | Yes |
| Sources | `DOGS`, `DOG_POOLS` and `PACK` in `src/data/cast.js`; `DOG_THREAD` in `src/data/missions.js`; `src/game/dogs.js`; `dogThread()` in `src/game/errands.js`; dog mail in `src/game/office.js` |

## Beats

<details>
<summary>Spoiler: collecting dogs</summary>

- The first time a dog speaks to Dustin, the notebook says: *"The dogs in this town talk. Nobody else has mentioned it."* and the thread starts: **Ask a dog to come with you**.
- Ask a dog to come ("Come on. With me.") and it follows. Walk it to Dustin's office and it stays. Each dog is +100 score.
- **Strays** taken in take half a mark off the [HR file](The-HR-File.md) ("rescued a dog").
- **Owned dogs** (Pretzel the jogger's, Mr. Buttons who is Aunt Carol's, Officer Kibble who is Officer Dunley's) can be taken: the option reads "Steal this dog." That adds a full mark to the HR file, earns *Technically A Felony*, and the owner, if nearby, objects ("Pretzel? PRETZEL? We were at mile ninety!").
- **Gravy** will not get up without a cupcake. That is the `cupcake` errand: see [Errand Catalogue](Errand-Catalogue.md).
- Two dogs in the office: "They have started holding meetings." Four: "They look organised. That cannot be good. Go and talk to them."
- Thread steps meanwhile: **Walk the dog to your office** → **Find more dogs ({n} in your office; 4 makes a meeting)**.

</details>

<details>
<summary>Spoiler: the six chapters</summary>

With four dogs in the office, the pack gives itself jobs: **chief**, **hunter**, **thinker** and **pup**, each taken by the first dog on that job's list who is in the office (see [Dogs](../Cast/Dogs.md)). Each chapter is a scene when Dustin talks to the pack. Any reply moves it on (+50 score, a little rage); walking away leaves it for later. Chapters come at least 20 seconds apart. If Dustin does not come to look, after a while: "Something is going on in your office. It sounds like a meeting. With barking."

| # | Chapter | Who speaks | What happens |
| --- | --- | --- | --- |
| 1 | THE ASSEMBLY | chief | "We had a meeting! I am Chief now!" The chief holds the Squeaky. Whoever holds the Squeaky may bark. |
| 2 | THE HUNT | hunter | The hunter wants to hunt the cat, which has a bed in the office, and has put printer toner on its face. |
| 3 | THE BEAST | pup | There is a Beast. It sits in the big chair. It is very tall. It sighs in the dark. |
| 4 | TWO TRIBES | chief | The hunter has taken half the pack to the corner with the cat bed, and taken the thinker's warm thing for a flag. |
| 5 | THE SQUEAKY | hunter | The Squeaky does not squeak any more. "There are no rules now." |
| 6 | THE BEAST IS TALL | hunter | "It is you. YOU are the Beast." |

After chapter 6 the pack hunts Dustin: **Turn around and be the adult**. They chase him and chant ("BEAST. BEAST. BEAST.").

While they wait for him, reading email in the office brings mail from *The Dogs (behind you)*, one per chapter: "MEETING. (typed with a nose)", "the small one has opinions. please advise", "do not look now but there is a BEAST"…

</details>

<details>
<summary>Spoiler: the finale</summary>

Talk to a hunting dog, or sigh with at least three of them close by. The hunter says "BEAST. BEAST. BEAST." and any reply ("SIT." / "What. Is going on. Here." / "I am too tired to be your Beast.") ends it:

- hunter: "...I am sitting. Why am I sitting. It feels so good."
- chief: "We had rules. Then we had toner. It went bad so fast. We were only in here one afternoon."
- thinker: "May I have my warm thing back."
- pup: "Are you taking us home? Is the office home? I would like the office to be home."
- Dustin: "Fine. You can stay. No tribes. And get off my desk."

The pack is done: −40 rage, +500 score, the hidden achievement *Lord Of The Fleas*. Every pack dog's title becomes "Good Dog. Reformed."

</details>

<details>
<summary>Spoiler: the show (evening, act 2)</summary>

Once the pack is done, in the evening: **The dogs have a question (your office)**. The pup asks: "Is tonight the show? We heard barking through the wall. It was people."

| Dustin says | Answer | Then |
| --- | --- | --- |
| "You can come. Back row. You sit." | pup: "We SIT. We are so good at it now. We learned it today." | Dustin: "Back row. Nobody barks at the tall lady." Hunter: "Which tall lady. ... I will not bark at any of them." → the pack is coming: thank-you, +300 score, −10 rage |
| "Dogs are not allowed in the house." | thinker: "There is no rule. I checked the rules. We ate the rules, but I checked first." | They ask again later |
| "Who told you about the show." | chief: "The Squeaky. It does not squeak any more. It knows things now." | They ask again later |

While a complaint to HR naming the dogs stands or has been told to everybody ([The Inbox](The-Inbox.md)), "You can come." gets the pup's answer and then chief: "We heard about the paper. The one you sent to the clipboard lady, with our name on it. We do not sit for that." Nothing is settled: no thank-you, no score, and they ask again later (`PACK.show.refuse`, `openShow()` in `src/game/dogs.js`).

The dogs' thank-you is recorded quietly (no banner): it is given at the show, in the ending.

</details>

## Branches and outcomes

<details>
<summary>Spoiler: outcome table</summary>

| Situation | Thank-you | Ending card |
| --- | --- | --- |
| Pack done, invited to the show | yes | THANKS: "The pack sat in the back row for two hours. At the bows the small one stood up and said: 'Thank you for the office.' An usher wrote it down as a bark." |
| Pack done, not invited | no | Priority-2 card: "Four dogs live in the technical director's office now. Nobody has asked. Nobody is going to." |
| Fewer than four dogs, or chapters not finished | no | none |

Hidden achievements here: *Pack Leader* (6 dogs), *No Dog Left Behind* (every dog), *Technically A Felony* (take an owned dog), *Lord Of The Fleas* (the finale).

</details>

## Effects on other storylines

<details>
<summary>Spoiler: what this storyline touches</summary>

- **[The HR File](The-HR-File.md)**: rescuing strays lowers the file, stealing dogs raises it. Once the pack is done and Dustin has collected at least two dogs, a third escape from the HR presentation unlocks: the pack votes Dustin into sensitivity training. See [The HR File](The-HR-File.md).
- **[Errand Catalogue](Errand-Catalogue.md)**: Gravy will only come after the `cupcake` errand.
- **[The Loop](../The-Loop.md)**: the dogs and the pack's progress appear to carry over to later days (they are not cleared by a new day). See [Story Open Questions](../Story-Open-Questions.md).
- **[Endings](../Endings.md)**: the dogs count towards *Seen* ("The dogs sat").
- **AI lines**: once they are coming to the show, an improvised dog knows it has been told about sitting.

</details>

## Flags

The dogs keep their own save data rather than story flags: `save.dogs` (who has been collected), `save.pack.beat` (0–6), `save.pack.done`, `save.dogsMet`. The thank-you is `dogs` in the day's thanks. See [Story Flags](../Story-Flags.md).

## Planned / ideas

*(Empty. Add unbuilt story for this thread here.)*

## Open questions

- Whether the dogs and the pack are meant to carry over to the next day. See [Story Open Questions](../Story-Open-Questions.md).

<!-- backlinks:start -->
## Linked from

- [Achievements](../../How-to-Play/Achievements.md)
- [Cast](../Cast/Cast.md)
- [Dog System](../../Mechanics/Dog-System.md)
- [Dogs](../Cast/Dogs.md)
- [Endings](../Endings.md)
- [Errand Catalogue](Errand-Catalogue.md)
- [Interactions](../Interactions.md)
- [Plot Map](../Plot-Map.md)
- [Story](../Story.md)
- [Story Open Questions](../Story-Open-Questions.md)
- [Storylines](Storylines.md)
- [The Casino](The-Casino.md)
- [The HR File](The-HR-File.md)
- [The Inbox](The-Inbox.md)
- [The Loop](../The-Loop.md)
- [Timeline](../Timeline.md)
<!-- backlinks:end -->
