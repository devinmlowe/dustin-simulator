[[Home]] › [[Story]]

# The Loop

**Spoiler-free:** Finishing the day starts it again. It is the same day, everybody is a little more stupid, and some things carry over.

Sources: `endEnding()` and `newDay()` in `src/main.js`; `story.newDay()` in `src/game/story.js`; `stupidity()` in `src/game/rules.js`; `THREADS.again`, `THREADS.ghost.again`, `NEW_GAME`, `ACT_AGAIN`, `STUPID_DAYS` and `SEEN` in `src/data/cast.js`.

## What a new day does

After the ending cards: **NEW GAME+.** "The same day. Everyone is a little more stupid. The set remembers." Dustin wakes at the start, and the act card is *LOAD-IN. AGAIN.*

| Resets | Carries over |
| --- | --- |
| The to-do list | The notebook |
| Every errand | Who has ever said thank you (`seen`) |
| The day's story flags and thank-yous | A little of what yesterday was like (`last`): the fog outcome, the casino outcome, whether the ghost light got its good night, and whether that was the *Seen* ending |
| The HR file (a clean file) | How many days there have been (`save.endings`) |
| The headliner's position and her argument (back to the lobby) | Score and achievements |
| The catwalk pigeons (back on the rail) | The HR exits already seen |
| Which story emails have been read (they arrive again) | The unread count on the monitor |
| | Publisher rats already found, and places already visited |
| | Where props were left, within one browser session: "the set remembers" (props are not saved, so a reload puts them back) (see [[Story Open Questions]]) |
| | The dogs in the office and the pack's progress (appears so: see [[Story Open Questions]]) |

## Getting more stupid

Every line hurts more on each new day: ×1.25 on day 2, ×1.5 on day 3, ×1.75 from day 4 on (it stops after three days: "Everyone is as stupid as they can get."). The production meeting and the cost of holding out against the headliner do not change.

## Who knows

<details>
<summary>Spoiler: the ghost light knows</summary>

The [[Ghost Light]] is the only one who knows the day is repeating. Its first line on a later day depends on yesterday (first match wins): the *Seen* ending → "You can stop, you know. I will leave a light on."; day 4 or later → "You have done this day {n} times. I have done it since nineteen eighty-four."; good night said → "You said good night. Then it was morning. The same one. I am sorry about that."; a casino night → "Last time it was a casino. I liked the carpet less."; the fog machine left → "Last time you left the fog machine. I could smell it from here."; otherwise "You again. Same day. I did not like to say anything." Full table: [[Three Small Things]].

</details>

<details>
<summary>Spoiler: everyone else almost knows</summary>

On a later day, three people have it on the tip of their tongue. Once each, ahead of anything else they say:

- **Lou**: "You look like you have had this day before." ("I have." → "Then you know what I'm going to pour.")
- **Marge**: "We are at places in five. I feel I have said that. It is in the report. It was already in the report."
- **Kyle**: "Dustin! Quick question. Have I asked you this already? It feels asked." ("What was the question." → "I don't know yet! But I remember the no.")

If the notebook still has *"Kyle knows about a noise. It is also a smell."*, the day starts with Kyle's thread already hinted. See [[What Kyle Did]].

</details>

<details>
<summary>Spoiler: the long game, Seen</summary>

The thank-yous from [[What Kyle Did]], [[To The End]], [[The Quiet One]], [[Three Small Things]] and [[The Dog Situation]] add up across days. The first ending after all five have been had is *Seen*. After it, the loop goes on and the ordinary endings come back. See [[Endings]].

</details>

## Planned / ideas

*(Empty.)*

<!-- backlinks:start -->
## Linked from

- [[Endings]]
- [[Ghost Light]]
- [[Interactions]]
- [[Kyle]]
- [[Lou]]
- [[Marge]]
- [[Save Data]]
- [[Story]]
- [[Story Engine]]
- [[Story Flags]]
- [[The Casino]]
- [[The Day]]
- [[The Dog Situation]]
- [[The Quiet One]]
- [[Three Small Things]]
- [[Timeline]]
- [[To The End]]
- [[What Kyle Did]]
<!-- backlinks:end -->
