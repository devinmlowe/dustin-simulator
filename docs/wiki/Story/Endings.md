[Home](../Home.md) › [Story](Story.md)

# Endings

**Spoiler-free:** Call places at Marge's desk (stage left) in the evening with 10 listed jobs done, and Dustin runs the show on headset (see [Games in the Game](../How-to-Play/Games-in-the-Game.md); from the second day he can go straight to the bows). Then the day ends in a run of cards about the day you had. A press moves to the next card. After the cards, Marge reads the show report in Dustin's office (on one night in a while, somebody else has already given it). Then the same day starts again: see [The Loop](The-Loop.md).

Sources: `ENDING`, `showCard()`, `TIERS`, `THANKS`, `SEEN` and `REPORT` in `src/data/cast.js`; `OUTBOX` (`cards`) in `src/data/missions.js` and `outbox.cards()` in `src/game/outbox.js`; `callPlaces()`, `afterBows()`, `endingLines()`, `startEnding()` and `endEnding()` in `src/main.js`; `src/game/report.js`; `src/game/narrator.js`.

<details>
<summary>Spoiler: the night the theory ends</summary>

On a day [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md) reached an ending (`theory.end`), a show that is run has a seventeenth cue after the blackout, which is not in the book: a second of the stage in wireframe, a toast, and a line in the report, but not one of the sixteen in the count, the score or *Go.* (`src/game/show.js`).

On a day it reached an ending that has not had him before, the Narrator takes the stage after the bows, before the cards: after cue 17 the bows come back lit, with mannequins on the actors' marks and him among them (or, with the show skipped, the bows simply stay lit); the colour drains out, the picture becomes an old television, and he closes the episode to camera. Then black, then the cards as usual. He is that night's show report: after the cards, the next morning comes straight away. Once per ending (`theory.narrated`); on a later night with the same ending, the curtain call and Marge's report are as usual.

The theory keeps the ending (`theory.ended`): THE THEORY in the notebook gains "Conclusion: the bit.", "Conclusion: landfill." or "Conclusion: it is a theatre.", the board a sheet, and the next morning the ghost light's first line remembers it, ahead of everything but the *Seen* line. The stage carries over, so on a later day Lou (or the ghost light) can be asked again, for another ending.

</details>

## How the cards are chosen

<details>
<summary>Spoiler: the order of the cards</summary>

1. **OPENING NIGHT** (title).
2. **Kept cards**, always shown when they apply:
   - Focus job done: "The show opened. Nobody noticed the lighting, which is how you know it was good." Not done: "…Everybody noticed the lighting. It was pointing at the exit sign."
   - After the show, how many cues Dustin called: all of them, "Dustin called every cue on time. Nobody noticed, which is how you know."; at least half, "Dustin called {n} of {of} cues. The rest were called by a short man in a headset."; fewer, "The show ran. The cues ran somewhere nearby."; went straight to the bows, "Dustin went straight to the bows. The show ran anyway. Marge called it herself. It is in the report."
   - "The director thanked the cast, the board, the donors, his mother, and 'the spirit of theatre'."
   - "At the curtain call the director thanked 'our technical director, Dustin'. A short man in a headset stood up and waved. He got flowers."
   - If *Wrong Dustin* was done: "The flowers were delivered to Dustin's office by mistake. So that is something."
3. **Competing cards**: of those that apply, the **4** with the highest priority, shown in the order they are written (on a tie, the one written first wins). Things that went wrong outrank things that went right, and how somebody's story came out outranks both. The theory's cards are written first, so on a day the theory was presented they are always among the four. The cards from email Dustin sent (`cards` in `OUTBOX`, `src/data/missions.js`) are written after all the others but the unread count, so they lose a tie.
4. **The HR tier's cards**: see [The HR File](Storylines/The-HR-File.md). If he left his performance review by a renegade exit, a card about how he left follows them.
5. **THANKS cards**, one for each person who said thank you today, in the order they said it.
6. **The credit**: "DUSTIN SIMULATOR, a {publisher} production, built with three.js and Rapier. Strike is at 9 AM." followed by the ending's name.

</details>

<details>
<summary>Spoiler: the competing cards</summary>

| Pri | Card (shortened) | When | Storyline |
| --- | --- | --- | --- |
| 4 | "Dustin presented the theory at The Dead Mic. Then he turned and looked straight at you." / "'OOOOORRRRRR, you are a bit of a lying liar that over commits to the bit.'" / "Lou poured the usual. The universe held. Strike is at 9 AM." (three cards) | `theory.end = bit` | [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md) |
| 4 | "Dustin explained the universe to Lou. Lou said 'Huh.'" / "The building is falling into a black hole at the speed of a production meeting. The show opened anyway." (two cards) | `theory.end = landfill` | [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md) |
<<<<<<< HEAD
| 4 | "The universe was archived at 11:14 PM. Other Dustin approved it. He got flowers." | `theory.end = landfill` and `theory.archived` (Other Dustin said YES to the build server today) | [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md) |
=======
| 4 | "The ghost light heard the whole theory. Then it said: 'Somebody built it, somebody lit it, and at nine they strike it. That is a set. It was still worth doing.'" | `theory.end = struck` | [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md) |
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)
| 4 | "The Plimpton Civic Playhouse was a casino for one night. It lost four hundred dollars…" | `casino = house` | [The Casino](Storylines/The-Casino.md) |
| 4 | "Ms. {last} sang to a full house, in a theatre. She thanked the Sapphire Sands…" | `casino = theatre` | [The Casino](Storylines/The-Casino.md) |
| 4 | "In the second act the fog machine went off by itself. The house smelled of warm apple…" | fog left, or hinted and nothing done | [What Kyle Did](Storylines/What-Kyle-Did.md) |
| 4 | "Dustin read Marge's report to the end. The end was about him. It was fair." | `report = bad` | [To The End](Storylines/To-The-End.md) |
| 3 | "Ms. {last} spent the first act looking for the cashier's cage…" | casino never settled | [The Casino](Storylines/The-Casino.md) |
| 3 | "Kyle coiled every cable around his elbow. They are springs now. There are thirty-one." | cable job not done | — |
| 3 | "Nobody put the ghost light out. Something in the dark had the stage to itself." | ghost job not done | [Three Small Things](Storylines/Three-Small-Things.md) |
| 3 | "Three pigeons watched from the catwalk. One of them left a review." | pigeons job not done | — |
| 3 | "A follow-up meeting has been scheduled about the meeting Dustin left…" | `walkout`: walked out of the meeting, or left the meeting by email to its fuse (`meetMail = walk`) | [The Production Meeting](Storylines/The-Production-Meeting.md) |
| 3 | "Dustin replied all. It has been printed and put up in the green room." | at least one Reply All today | [The Inbox](Storylines/The-Inbox.md) |
| 3 | "{sender} wrote to the technical director and got an answer within the hour. The technical director was Other Dustin." | `odAnswered`: an ignored email ran out in the evening | [The Inbox](Storylines/The-Inbox.md) |
| 3 | "Dustin reached inbox zero today. {n} of them were still burning." | `zero` is a number: he reached inbox zero with archived threads still burning | [The Inbox](Storylines/The-Inbox.md) |
| 3 | "Kyle broke something while running an errand for Dustin. He has not said what…" | a favour asked of Kyle went `broke`, and its reply was left to the end of its fuse | [The Inbox](Storylines/The-Inbox.md) |
| 3 | "Other Dustin attended the production meeting by email. He replied YES to all seven." | `meetMail = other` | [The Production Meeting](Storylines/The-Production-Meeting.md) |
| 3 | "The production meeting is still going, by email. It is on reply two hundred and eleven." | `meetMail = snow` | [The Production Meeting](Storylines/The-Production-Meeting.md) |
| 3 | "The set was redesigned at 7:15 PM. By Other Dustin…" / "The board halved the lighting budget, as agreed…" / "Other Dustin accepted a follow-up meeting for Dustin…" / "Nine hazers were delivered during the second act…" / "There was a parade. Nobody knows whose…" (one for each) | `odYes:{key} = card`: a YES from forwarding to Other Dustin happened (from Bartholomew, the board, Marge, Steve, or anybody else) | [The Inbox](Storylines/The-Inbox.md) |
| 3 | "Somebody complained to HR about {name} today. Everybody knows who. Nobody has said." | `hrTold`: the one he named told everybody | [The Inbox](Storylines/The-Inbox.md) |
| 3 | "HR held a mediation in Dustin's office. It was about the complaints. Dustin was the complaints." | `hrMediated`: a third complaint to HR in a day | [The Inbox](Storylines/The-Inbox.md) |
| 2 | "Ms. {last} tipped the dealers. There were dealers. Deb had made them vests." | `casino = house` | [The Casino](Storylines/The-Casino.md) |
| 2 | "The cast found the stage on the first try, having been thrown off it that afternoon." | actors job done | — |
| 2 | "Dustin had fifteen seconds to himself today. He is still thinking about them." | break job done | — |
| 2 | "Every errand was handled. Three more arrived during the bows." | every errand done | [Errand Catalogue](Storylines/Errand-Catalogue.md) |
| 2 | "Four dogs live in the technical director's office now…" | pack done, dogs not invited | [The Dog Situation](Storylines/The-Dog-Situation.md) |
| 2 | "Dustin reached inbox zero today. It lasted until he left the room." | `zero = true`: he reached inbox zero with nothing archived still burning | [The Inbox](Storylines/The-Inbox.md) |
| 2 | "Dustin answered every email that needed an answer. Nobody noticed. That is how you know." | every email that wanted an answer and had arrived was answered: a Reply, its sender answered in person, or (the meeting by email) read to the end (`office.tally`) | [The Inbox](Storylines/The-Inbox.md) |
| 2 | "Kyle ran an errand his way. It is done. Nobody can say how." | `kyleOut = way`: the latest favour asked of Kyle | [The Inbox](Storylines/The-Inbox.md) |
| 1 | "Kyle coiled one cable correctly. He does not know which one." | cable job done | — |
| 1 | "The ghost light stayed on all night. It had notes." | ghost job done | [Three Small Things](Storylines/Three-Small-Things.md) |
| 1 | "Ms. {last} played to a full house and tipped the 'dealers' forty dollars each." | diva job done with no `casino` flag (only from saves older than the casino storyline) | [The Casino](Storylines/The-Casino.md) |
| 1 | "Kyle ran an errand for Dustin today. He has printed the email. It is on his mom's fridge." | `kyleOut = fine`: the latest favour asked of Kyle | [The Inbox](Storylines/The-Inbox.md) |
| 1 | "The production meeting happened by email. It was seven emails long. It could have been a meeting." | `meetMail = read` | [The Production Meeting](Storylines/The-Production-Meeting.md) |
| 0 | "There are {n} unread emails." | always | [The Inbox](Storylines/The-Inbox.md) |

</details>

<details>
<summary>Spoiler: the three tiers</summary>

| Tier | Ending name | From |
| --- | --- | --- |
| good | **Professional** | the day's record under 2 |
| neutral | **Fine.** | 2 to under 5 |
| bad | **A File Of Its Own** | 5 and over |

The record is what was written down today, not how full the HR file is when places is called. With a record of 2 or more there is a performance review before the show, which can move the ending a band up, or make it the bad one. A casino night adds " (House Rules)" to the name, e.g. *Fine. (House Rules)*. Card text, the record and the review: [The HR File](Storylines/The-HR-File.md).

</details>

<details>
<summary>Spoiler: the THANKS cards</summary>

| Who | Card |
| --- | --- |
| [Kyle](Cast/Kyle.md) | Fixed: "Kyle said thank you. Out loud, on headset, during a quiet scene. It was the best cue of the night." Covered: "The fog machine sat the show out under a sign. Kyle said thank you. The sign got a mention in the review." |
| [Marge](Cast/Marge.md) | "Marge thanked Dustin in writing, on page 94 of a report nobody else will finish. It is the only page with no action items." |
| [Lou](Cast/Lou.md) | "Lou closed The Dead Mic for the first time in eleven years and sat in row K. Afterwards Lou said: 'Good lights.' Then: 'Thank you.' Then nothing, which was the best part." |
| [Ghost Light](Cast/Ghost-Light.md) | "After the house emptied, the ghost light said thank you. Nobody heard it but Dustin, which is how it prefers things." |
| [Dogs](Cast/Dogs.md) | "The pack sat in the back row for two hours. At the bows the small one stood up and said: 'Thank you for the office.' An usher wrote it down as a bark." |

</details>

## The last ending: Seen

<details>
<summary>Spoiler: Seen</summary>

When all five who can notice (Kyle, Marge, Lou, the ghost light, the dogs) have said thank you, **over however many days it took**, the next time places is called the ending is *Seen*, whatever the HR file says:

1. "OPENING NIGHT. AGAIN."
2. "Kyle said it. Marge wrote it down. Lou sat through it. The dogs sat. The lamp stayed on."
3. "The director thanked the other Dustin."
4. "Dustin was asked how it went. Dustin said: 'Good.'"
5. "Nobody had heard him say that before. Marge put it in the report."
6. "DUSTIN SIMULATOR, a {publisher} production. Strike is at 9 AM. This time it is." — *ending: Seen*

It earns the hidden achievement *Seen*. It happens once: afterwards the day goes on repeating and the ordinary endings come back. The ghost light opens the next day, and every day after it, with "You can stop, you know. I will leave a light on."

</details>

## Achievements

Getting through the day earns *Fine.* (the achievement). See [Achievements](../How-to-Play/Achievements.md).

<!-- backlinks:start -->
## Linked from

- [Achievements](../How-to-Play/Achievements.md)
- [Dustin](Cast/Dustin.md)
- [Games in the Game](../How-to-Play/Games-in-the-Game.md)
- [Gets The Credit](Storylines/Gets-The-Credit.md)
- [HR File System](../Mechanics/HR-File-System.md)
- [Interactions](Interactions.md)
- [Patience and Meltdowns](../How-to-Play/Patience-and-Meltdowns.md)
- [Plot Map](Plot-Map.md)
- [Story](Story.md)
- [Story Open Questions](Story-Open-Questions.md)
- [Story: lines, flags and ending cards](../Mechanics/Design-Notes/Email-and-HR-Story.md)
- [Storylines](Storylines/Storylines.md)
- [The Casino](Storylines/The-Casino.md)
- [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md)
- [The Dog Situation](Storylines/The-Dog-Situation.md)
- [The Headliner](Cast/The-Headliner.md)
- [The HR File](Storylines/The-HR-File.md)
- [The Inbox](Storylines/The-Inbox.md)
- [The Loop](The-Loop.md)
- [The Production Meeting](Storylines/The-Production-Meeting.md)
- [The Quiet One](Storylines/The-Quiet-One.md)
- [Three Small Things](Storylines/Three-Small-Things.md)
- [Timeline](Timeline.md)
- [What Kyle Did](Storylines/What-Kyle-Did.md)
<!-- backlinks:end -->
