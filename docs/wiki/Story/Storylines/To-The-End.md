[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# To The End

**Summary (spoiler-free):** [Marge](../Cast/Marge.md), the stage manager, has written rehearsal report #213. It is 94 pages long. It is about Dustin. Nobody has ever read one to the end.

| | |
| --- | --- |
| Whose | [Marge](../Cast/Marge.md) |
| Also involves | Steve (rentals), Mrs. Pennington-Voss, the production meeting, [The HR File](The-HR-File.md) |
| Spans | Groundwork at any time → the report in the evening |
| Notebook title | *To The End* (it is an errand: `report`) |
| Thank-you | Yes, unless the last page is the `bad` one (and even then it can be earned back) |
| Sources | `THREADS.marge` in `src/data/cast.js`; `report`, `sandwich` and `form` in `ERRANDS` (`src/data/missions.js`); Marge's part of `src/game/threads.js`; the meeting in `src/game/dialogue.js` |

## Beats

<details>
<summary>Spoiler: the groundwork (any act)</summary>

The report errand does not exist until three things are true, in any order:

1. **The sandwich is back.** Errand `sandwich` (*Property Of Props*), from Marge: her prop sandwich, in every show since 1998, is missing. It is on the roof, somebody's lunch spot. Bring it to Marge at stage left. "It has a bite out of it. I am putting that in the report."
2. **Form 12-B is filed.** Errand `form` (*Sign Here*), from Steve or his email: get Marge to sign it, then file it in the cabinet in Dustin's office ("Under S, for 'Steve's problem'").
3. **A production meeting has been sat through** (`metSat`). See [The Production Meeting](The-Production-Meeting.md).

If Dustin walked out of the meeting and has not sat through one since, Marge has a line, once:

> "You left the meeting. The report has a gap where you were. I cannot close a report with a gap in it."

</details>

<details>
<summary>Spoiler: the report (evening, act 2)</summary>

With the groundwork done, in the evening the errand `report` appears: Marge asks, and the email *"Rehearsal report #213 (FINAL) (final 2) (it is about you)"* arrives.

1. **Read Marge's report. All of it.** At the lectern by her desk, stage left. One press per page:
   - "REHEARSAL REPORT #213. Page 1 of 94." — "Item 1: the sandwich has been recovered. See appendix C: bite."
   - "Page 47." — "Item 212: form 12-B was filed. Under S. This has been logged as initiative."
   - **Page 94**, which depends on Dustin's record with [HR](The-HR-File.md) at that moment (the record, not the file: it does not wear off):

     | HR tier | Page 94 |
     | --- | --- |
     | good | "Technical: no notes." — "Thank you, Dustin. (This line is not an action item.)" |
     | neutral | "Technical: no notes. Conduct: some notes. See pages 60 to 93." — "Thank you, Dustin. Per the above." |
     | bad | "Technical: no notes. Conduct: see the other report. The other report is longer." — "Thank you is deferred, pending review." |

   The tier at that moment is saved as the flag `report`.
2. **Tell Marge you read it.** She opens a scene:
   > "You read it. To the end. Nobody reads it to the end. The end has been there since two thousand and nine."

   Any of the three replies closes it ("You wrote thank you." / "Page ninety-four has a typo." / "No notes."). If `report` is not `bad`, **THANK YOU.** follows a few seconds later.

</details>

## Branches and outcomes

<details>
<summary>Spoiler: outcome table</summary>

| Situation | Thank-you | Ending card |
| --- | --- | --- |
| Read with a good or neutral record, told Marge | yes | THANKS: "Marge thanked Dustin in writing, on page 94 of a report nobody else will finish…" |
| Read with a bad record | not yet | Priority-4 card: "Dustin read Marge's report to the end. The end was about him. It was fair." |
| Read with a bad record, **then** the record improves (a presentation sat through, a stray taken in) and he reads page 94 again | yes, if he has already told Marge | "Page 94 has been revised. In pen. Marge does not use pen." `report` is updated to the new tier. |
| Groundwork not done by the evening | — | The errand never appears |

Reading the binder before the errand exists only shows: "Ninety-four pages. It is about you. It is not final yet. It is never final yet."

</details>

## Effects on other storylines

<details>
<summary>Spoiler: what this storyline touches</summary>

- **[The Production Meeting](The-Production-Meeting.md)**: sitting through it (`metSat`) is required; walking out (`walkout`) causes the "gap" line and a priority-3 ending card about a follow-up meeting.
- **[The HR File](The-HR-File.md)**: the record decides page 94. Separately, having talked to Marge at all unlocks the *blackout* escape from the HR presentation.
- **[Errand Catalogue](Errand-Catalogue.md)**: the sandwich and form 12-B errands are prerequisites. Form 12-C (`form2`) is not.
- **[The Casino](The-Casino.md)**: in a casino town, Marge says "Places in five. Bets in four. Both are in the report."
- **[The Loop](../The-Loop.md)**: on a later day Marge's first line is "We are at places in five. I feel I have said that…"
- **AI lines**: until the report is read, an improvised Marge never says what is on the last page.

</details>

## Flags

`metSat`, `walkout`, `margeGap`, `report` (`good` \| `neutral` \| `bad`). The errands' own state is kept separately from flags. See [Story Flags](../Story-Flags.md).

## Planned / ideas

*(Empty. Add unbuilt story for this thread here.)*

## Open questions

- None noted yet. See also [Story Open Questions](../Story-Open-Questions.md).

<!-- backlinks:start -->
## Linked from

- [Cast](../Cast/Cast.md)
- [Endings](../Endings.md)
- [Errand Catalogue](Errand-Catalogue.md)
- [Interactions](../Interactions.md)
- [Marge](../Cast/Marge.md)
- [Plot Map](../Plot-Map.md)
- [Story](../Story.md)
- [Storylines](Storylines.md)
- [The HR File](The-HR-File.md)
- [The Loop](../The-Loop.md)
- [The Production Meeting](The-Production-Meeting.md)
- [Timeline](../Timeline.md)
<!-- backlinks:end -->
