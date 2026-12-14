[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# The HR File

**Summary (spoiler-free):** A row of marks under the patience meter: what everybody else thinks of Dustin. It fills with trouble and wears off when he keeps his head down. If it fills, Human Resources comes looking, and the presentation that follows can be lost. Behind the file is a record of the day that does not wear off, and at the end of the day the record decides which ending he gets.

| | |
| --- | --- |
| Whose | [Dustin](../Cast/Dustin.md) |
| Also involves | The HR reps, Marge, the dogs, the fly crew |
| Spans | All day |
| Thank-you | No |
| Sources | `HR` and `TIERS` in `src/data/cast.js`; `WANTED`, `RECORD`, `BOSS`, `TROUBLE` and the scenarios in `src/game/wanted.js`. System details: [HR File System](../../Mechanics/HR-File-System.md) |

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
| Hang the Out of Office sign on his door | +1, or +2 from the second time in a day, and it stays (see below) |

It starts wearing off 10 seconds after the last trouble, at one mark every 75 seconds, three times faster in Dustin's office. A new day starts with a clean file.

A mark from replying all to an email (see [The Inbox](The-Inbox.md)) does not wear off: everyone saw it. Neither do the marks for hanging the Out of Office sign: HR reads every sign. Each one raises a floor under the file by a mark, and nothing takes the file below the floor until the act changes. Two in one act keep him two marks closer to HR for the rest of it. The floor stops at three marks, one short of HR coming to look, so held marks alone never bring her. A write-up (below) holds a mark too, for the rest of the day, and the three are counted together.

## The record

Everything in the table above that adds to the file adds the same to the **record** (`save.hr.record`), and the stray takes the same off it. The record never wears off. Besides the stray, only sitting through a presentation takes anything off it. It is not on the HUD: it is on the presentation's first slide ("YOUR RECORD: 3 INCIDENTS TODAY"), on the performance review's title slide, on page 94 of Marge's report and in the ending. The first time anything goes on it each day there is a toast: "That has been added to your record. You have a record now." A new day starts with none.

The file decides when HR comes. The record decides the ending, and whether there is a performance review.

| Marks | Label | What happens |
| --- | --- | --- |
| 1 | HR FILE: NOTED | "Somebody saw that." |
| 2 | HR FILE: A PATTERN | "People are talking. About you. Not to you." |
| 3 | HR FILE: CONCERNING | Nobody walks over to talk to him. ("Which is the first good news today.") |
| 4 | HR FILE: ON THEIR WAY | HR comes looking. She gives up if the file drops below 3.5 before she finds him. If he gets to his computer first he can send her to somebody else: "A concern about {name}" ([The Inbox](The-Inbox.md)). |
| 5 | HR FILE: HERE | He is in his office for thirty seconds on professionalism. |

## Beats

<details>
<summary>Spoiler: the presentation</summary>

Pat From HR: "Hi Dustin. Have a seat. This will only take thirty seconds. That is a lie. It will feel much longer." A title slide with his record, then six slides: PROFESSIONALISM, HANDS, FEELINGS, THE STAGE, QUIZ, THANK YOU. Trying a door is "part of the presentation".

- **The drip.** While it plays his patience goes: nothing on the title slide, 1 a second on the first slide and 0.3 a second more on each slide after it. The meter's ordinary rise and fall is off until it is over.
- **The pop quiz.** Some slides end in one (the QUIZ slide always does, unless THE THEORY's slide is in the deck and takes its quiz: [The Cosmic Landfill](The-Cosmic-Landfill.md)): a question and three answers in the dialogue box, keys 1 to 3 or a tap, four seconds. The drip waits while it is up. The right answer is always the most HR one ("Which of these is a hostile gesture?" "Both, and also eye contact"). Right: the drip on the next slide is a fifth of what it would be. Wrong, or no answer: one more slide (REMEDIAL, "because of that answer"). There are ten questions in `HR.quiz`. If he read HR's pre-read first ([The Inbox](The-Inbox.md)), the right answer on every quiz of this presentation has a small star on it, which HR forgot to take off the slide.
- **Sit through it**: marks come off the file and the record (table below), and it costs email: 12 more unread a slide, and a notch on every ignored email when it ends ([The Inbox](The-Inbox.md)). Walking out of it costs no email. Achievement *Thank You For Your Attention*.
- **Melt down in front of HR**: *written up*. The file goes to 5, and one mark of it for each write-up cannot wear off for the rest of the day (at most three). HR takes a coffee: two sips in the production meeting, not three. The record gets +2 on top of the meltdown's own +1.5. The presentation is over, and HR does not come back for two minutes. Achievement *See Me After*.
- **Shove the presenter**, and leave before she is back up: the *renegade exit*. The file is set to 3 marks afterwards, the record stays as it is, and HR does not come back for two minutes. Achievement *Renegade Exit*.

Each visit in the same day is harder:

| Visit today | Off the file | Off the record | Slides | Quizzes | Drip |
| --- | --- | --- | --- | --- | --- |
| 1st | −3 | −1.5 | 6 | 1 | ×1 |
| 2nd | −2 | −1 | 7 | 2 | ×1.2 |
| 3rd and later | −1 | −0.5 | 8 | 2 | ×1.4 |

</details>

<details>
<summary>Spoiler: the performance review</summary>

When places is called with a record of 2 or more, HR holds a performance review first, in his office: "Dustin. Before you call places. Your performance review." Its title slide says which band the record is in (SATISFACTORY, CONCERNING, EXTENSIVE). It is the third visit's presentation with three quizzes, and nothing comes off the file or the record for sitting through it. There is one a day. When it is over, places goes ahead by itself (after a write-up, once he has woken up). Places cannot be called while HR already has him.

| How it goes | The ending |
| --- | --- |
| He sits through it | one band better than the record says |
| He is written up | bad |
| He escapes | the band the record says, and a card for the way he left: through "five people from Human Resources", "on stage, in front of a full house", "chaired by a dog", or "flown out ... on line twelve" |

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

When places is called, the record decides the tier, unless a performance review moves it (above):

| Record | Tier | Ending name | Cards |
| --- | --- | --- | --- |
| under 2 | good | **Professional** | "Human Resources sent a card. It says 'Thank you for your professionalism.' Somebody has underlined 'your'." · "Dustin said: 'Fine.' He meant it." |
| 2 to under 5 | neutral | **Fine.** | "Dustin was asked how it went. Dustin said: 'Fine.'" |
| 5 and over | bad | **A File Of Its Own** | "Human Resources has opened a file. It is the thickest file in the building. It has its own file." · "Dustin was asked how it went. Nobody asked twice." |

The *Seen* ending ignores the tier. See [Endings](../Endings.md).

</details>

## Effects on other storylines

<details>
<summary>Spoiler: what this storyline touches</summary>

- **[To The End](To-The-End.md)**: page 94 of Marge's report reads the record's tier when Dustin reads it, and can be revised later if the record improves.
- **[The Dog Situation](The-Dog-Situation.md)**: strays lower the file and the record, stolen dogs raise them; a finished pack unlocks the dogs exit.
- **[The Production Meeting](The-Production-Meeting.md)**: a write-up costs a sip of coffee.
- **[Endings](../Endings.md)**: the tier and the ending's name. With a bad ending Pat From HR is in row A for the show.

</details>

## Flags

`recorded` (the first-time toast has been shown), `review` (how the performance review went: `sat`, `writeup`, or the exit he left by) and `verdict` (the ending tier the review settled on). The file is `save.wanted`; the visits, sittings, escapes and exits seen are in `save.hr`, with the day's `record`, `writeups` and `today` (visits today). See [Story Flags](../Story-Flags.md) and [Save Data](../../Mechanics/Save-Data.md).

## Planned / ideas

The design this was built from: [HR as a boss](../../Mechanics/Design-Notes/Email-and-HR-HR-Boss.md) in the design notes. The pieces it named around HR (the inbox, complaints, the pre-read) are built: see [HR File System](../../Mechanics/HR-File-System.md) and [Email System](../../Mechanics/Email-System.md).

## Open questions

- None noted yet. See also [Story Open Questions](../Story-Open-Questions.md).

<!-- backlinks:start -->
## Linked from

- [Achievements](../../How-to-Play/Achievements.md)
- [Cast](../Cast/Cast.md)
- [Dustin](../Cast/Dustin.md)
- [Endings](../Endings.md)
- [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md)
- [HR as a boss: the file and the record](../../Mechanics/Design-Notes/Email-and-HR-HR-Boss.md)
- [HR File System](../../Mechanics/HR-File-System.md)
- [Interactions](../Interactions.md)
- [Marge](../Cast/Marge.md)
- [Patience and Meltdowns](../../How-to-Play/Patience-and-Meltdowns.md)
- [Plot Map](../Plot-Map.md)
- [Story](../Story.md)
- [Story: lines, flags and ending cards](../../Mechanics/Design-Notes/Email-and-HR-Story.md)
- [Storylines](Storylines.md)
- [The Day](../The-Day.md)
- [The Dog Situation](The-Dog-Situation.md)
- [The Inbox](The-Inbox.md)
- [The Production Meeting](The-Production-Meeting.md)
- [To The End](To-The-End.md)
<!-- backlinks:end -->
