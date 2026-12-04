[[Home]] › [[Story]]

# The Day

*Spoiler-free.* The premise, the setting, and how one day is put together. Nothing here gives away a storyline.

## Premise

Dustin is the technical director of the Plimpton Civic Playhouse: tall, red-haired, and surrounded by people who have questions. Tonight a show opens. Tonight's headliner is a legend who is sure the theatre is a casino. Every stupid thing Dustin hears costs him patience. Enough of it and reality breaks.

## Setting

The theatre (stage, house, lighting booth, catwalk, scene shop, green room, dressing room, dimmer room, prop storage, Dustin's office, the lobby and box office) and the town around it: Nuts & Bolts Hardware, Grounds For Dismissal (coffee), The Dead Mic (bar), the park, the loading dock, the parking lot, and a roof nobody is allowed on. Places and coordinates: [[World and Map]].

## Three acts

The day has three acts. The clock does not move them: the to-do list does.

| Act | Card | Time | Opens when |
| --- | --- | --- | --- |
| 0 | LOAD-IN | 9:00 AM | The day starts |
| 1 | TECH | 2:00 PM | 3 of the morning's 5 jobs are done |
| 2 | HALF HOUR | 7:30 PM | 3 of the afternoon's 5 jobs are done |

- Each act adds five jobs to the to-do list (15 in all).
- Nothing in town is ever locked. A job done before its act opens is ticked off when the list catches up to it.
- In the evening, with 10 listed jobs done, Dustin can call places at the stage manager's desk (stage left). That ends the day.

Source: `ACTS` and `ACT_GATE` in `src/data/cast.js`; `TASKS`, `checkAct()` and `canCallPlaces()` in `src/game/rules.js`.

## What runs through the day

- **The to-do list**: fifteen jobs, five per act. See [[The To-Do List and Map]].
- **Errands**: small jobs people ask for, or that turn up by email. See [[Errand Catalogue]] (spoilers).
- **Storylines**: a few people have a story that runs from morning to evening. See [[Storylines]] (spoilers).
- **The HR file**: what everyone else thinks of Dustin. It decides which ending tier he gets. See [[The HR File]] (spoilers).

## After the day

Calling places plays the ending cards, then the same day starts again, and everyone is a little more stupid. Some things carry over. See [[The Loop]] (spoilers).

<!-- backlinks:start -->
## Linked from

- [[Getting Started]]
- [[Home]]
- [[How to Play]]
- [[Story]]
- [[The To Do List and Map]]
- [[Timeline]]
- [[World and Map]]
<!-- backlinks:end -->
