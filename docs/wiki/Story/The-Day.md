[Home](../Home.md) › [Story](Story.md)

# The Day

*Spoiler-free.* The premise, the setting, and how one day is put together. Nothing here gives away a storyline.

## Premise

Dustin is the technical director of the Plimpton Civic Playhouse: tall, red-haired, and surrounded by people who have questions. Tonight a show opens. Tonight's headliner is a legend who is sure the theatre is a casino. Every stupid thing Dustin hears costs him patience. Enough of it and reality breaks.

## Setting

The theatre (stage, house, lighting booth, catwalk, scene shop, green room, dressing room, dimmer room, prop storage, Dustin's office, the lobby and box office) and the town around it: Nuts & Bolts Hardware, Grounds For Dismissal (coffee), The Dead Mic (bar), the park, the loading dock, the parking lot, and a roof nobody is allowed on. Places and coordinates: [World and Map](../Mechanics/World-and-Map.md).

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

- **The to-do list**: fifteen jobs, five per act. See [The To-Do List and Map](../How-to-Play/The-To-Do-List-and-Map.md).
- **Errands**: small jobs people ask for, or that turn up by email. See [Errand Catalogue](Storylines/Errand-Catalogue.md) (spoilers).
- **Storylines**: a few people have a story that runs from morning to evening. See [Storylines](Storylines/Storylines.md) (spoilers).
- **The HR file**: what everyone else thinks of Dustin. The record behind it decides which ending tier he gets. See [The HR File](Storylines/The-HR-File.md) (spoilers).

## After the day

Calling places starts the show, then plays the ending cards and Marge's show report, then the same day starts again, and everyone is a little more stupid. Some things carry over. See [The Loop](The-Loop.md) (spoilers).

<!-- backlinks:start -->
## Linked from

- [Dustin Simulator Wiki](../Home.md)
- [Getting Started](../How-to-Play/Getting-Started.md)
- [How to Play](../How-to-Play/How-to-Play.md)
- [Story](Story.md)
- [The To-Do List and Map](../How-to-Play/The-To-Do-List-and-Map.md)
- [Timeline](Timeline.md)
- [World and Map](../Mechanics/World-and-Map.md)
<!-- backlinks:end -->
