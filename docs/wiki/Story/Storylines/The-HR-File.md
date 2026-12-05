[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# The HR File

**Summary (spoiler-free):** A row of marks under the patience meter: what everybody else thinks of Dustin. It fills with trouble and wears off when he keeps his head down. If it fills, Human Resources comes looking. At the end of the day, how full it is decides which ending he gets.

| | |
| --- | --- |
| Whose | [Dustin](../Cast/Dustin.md) |
| Also involves | The HR reps, Marge, the dogs, the fly crew |
| Spans | All day |
| Thank-you | No |
| Sources | `HR` and `TIERS` in `src/data/cast.js`; `WANTED`, `TROUBLE` and the scenarios in `src/game/wanted.js`. System details: [HR File System](../../Mechanics/HR-File-System.md) |

## What fills it, and what empties it

| Trouble | Marks |
| --- | --- |
| Shove somebody | +0.3 |
| Shove the law or the entourage | +0.45 |
| Throw something at somebody | +0.3 |
| A meltdown | +1.5 |
| Kick the air handler on the roof (outside its errand) | +0.15 |
| Throw somebody's lunch off the roof | +0.5 |
| Take somebody's dog | +1 |
| Take in a stray dog | −0.5 |
| Reply all to an email | +1, and it stays (see below) |

It starts wearing off 10 seconds after the last trouble, at one mark every 75 seconds, three times faster in Dustin's office. A new day starts with a clean file.

A mark from replying all to an email (see [The Inbox](The-Inbox.md)) does not wear off: everyone saw it. Each one raises a floor under the file by a mark, and nothing takes the file below the floor until the act changes. Two in one act keep him two marks closer to HR for the rest of it. The floor stops at three marks, one short of HR coming to look, so held marks alone never bring her.

| Marks | Label | What happens |
| --- | --- | --- |
| 1 | HR FILE: NOTED | "Somebody saw that." |
| 2 | HR FILE: A PATTERN | "People are talking. About you. Not to you." |
| 3 | HR FILE: CONCERNING | Nobody walks over to talk to him. ("Which is the first good news today.") |
| 4 | HR FILE: ON THEIR WAY | HR comes looking. She gives up if the file drops below 3.5 before she finds him. |
| 5 | HR FILE: HERE | He is in his office for thirty seconds on professionalism. |

## Beats

<details>
<summary>Spoiler: the presentation</summary>

Pat From HR: "Hi Dustin. Have a seat. This will only take thirty seconds. That is a lie. It will feel much longer." Six slides: PROFESSIONALISM, HANDS, FEELINGS, THE STAGE, QUIZ, THANK YOU. Trying a door is "part of the presentation".

- **Sit through it**: three marks come off the file. Achievement *Thank You For Your Attention*.
- **Shove the presenter**, and leave before she is back up: the *renegade exit*. The file is set to 3 marks afterwards, and HR does not come back for two minutes. Achievement *Renegade Exit*.

</details>

<details>
<summary>Spoiler: the four renegade exits</summary>

Which exit happens depends on how far the story has got. Of those unlocked, the one Dustin has seen least comes next, so none repeats while there is one he has not seen. The count is kept across days.

| Exit | Unlocked by | What happens |
| --- | --- | --- |
| **Conga** | Always | Every attempt on a door brings another rep from another decade of workplace training (Gary 1983, Donna 1996, Brayden 2009, Corporate Video Man 1974). At five they form a conga line across the door ("One, two, three, compliance!") and go down like dominoes. |
| **Blackout** | Having talked to [Marge](../Cast/Marge.md) at least once | "GO: LX 99. BLACKOUT." The booth takes the shove as a cue. Lights up: he is on stage, mid-presentation, in front of a full house. Out through a stage door, in character. "Exit, pursued by HR." |
| **Dogs** | [The Dog Situation](The-Dog-Situation.md) finished, and at least two dogs collected | "The pack has called an emergency meeting. You are on the agenda." They vote him into sensitivity training, taught by the dog with the Squeaky. Steal the Squeaky to get out. |
| **Swat** | Every other unlocked exit seen at least once (the dogs one only counts if there was a dog saga to have) | "FLY CREW, STAND BY." The fly crew comes down through the ceiling, clips him, and flies him out like scenery. "The crew does not ask why. The crew never asks why." |

</details>

## Branches and outcomes

<details>
<summary>Spoiler: the three ending tiers</summary>

When places is called, the file decides the tier:

| File | Tier | Ending name | Cards |
| --- | --- | --- | --- |
| under 1.5 marks | good | **Professional** | "Human Resources sent a card. It says 'Thank you for your professionalism.' Somebody has underlined 'your'." · "Dustin said: 'Fine.' He meant it." |
| 1.5 to under 3.5 | neutral | **Fine.** | "Dustin was asked how it went. Dustin said: 'Fine.'" |
| 3.5 and over | bad | **A File Of Its Own** | "Human Resources has opened a file. It is the thickest file in the building. It has its own file." · "Dustin was asked how it went. Nobody asked twice." |

The *Seen* ending ignores the tier. See [Endings](../Endings.md).

</details>

## Effects on other storylines

<details>
<summary>Spoiler: what this storyline touches</summary>

- **[To The End](To-The-End.md)**: page 94 of Marge's report reads the tier when Dustin reads it, and can be revised later if the file improves.
- **[The Dog Situation](The-Dog-Situation.md)**: strays lower the file, stolen dogs raise it; a finished pack unlocks the dogs exit.
- **[Endings](../Endings.md)**: the tier and the ending's name.

</details>

## Flags

None in the day's story flags. The file is `save.wanted`; the visits, sittings, escapes and exits seen are in `save.hr`. See [Story Flags](../Story-Flags.md) and [Save Data](../../Mechanics/Save-Data.md).

## Planned / ideas

Designed, not built: HR becomes the day's recurring boss, and what it writes down decides the ending. See [HR as a boss](../../Mechanics/Design-Notes/Email-and-HR-HR-Boss.md) in the design notes.

## Open questions

- None noted yet. See also [Story Open Questions](../Story-Open-Questions.md).

<!-- backlinks:start -->
## Linked from

- [Achievements](../../How-to-Play/Achievements.md)
- [Cast](../Cast/Cast.md)
- [Dustin](../Cast/Dustin.md)
- [Endings](../Endings.md)
- [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md)
- [HR File System](../../Mechanics/HR-File-System.md)
- [Interactions](../Interactions.md)
- [Marge](../Cast/Marge.md)
- [Patience and Meltdowns](../../How-to-Play/Patience-and-Meltdowns.md)
- [Story](../Story.md)
- [Storylines](Storylines.md)
- [The Day](../The-Day.md)
- [The Dog Situation](The-Dog-Situation.md)
- [The Inbox](The-Inbox.md)
- [To The End](To-The-End.md)
<!-- backlinks:end -->
