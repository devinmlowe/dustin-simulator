[Home](Home.md)

# About This Wiki

How this wiki is written, published and checked.

## Where it lives

- The source is `docs/wiki/` in the repository. A workflow publishes it to the GitHub wiki, so **edit the files in the repository** through a pull request. Edits made in the wiki's web editor will be overwritten.
- Folders (`How-to-Play/`, `Mechanics/`, `Story/`) are only for tidiness in the repository. The wiki finds a page by its file name wherever it is, so **every file name must be unique** across all folders.
- Mechanics that are designed but not built yet live in [Design Notes](Mechanics/Design-Notes/Design-Notes.md). The GitHub issue for each piece is the source of truth.
- A wiki-only pull request should be titled `docs: ...` so it does not cut a game release (see [Build CI and Releases](Mechanics/Build-CI-and-Releases.md)).

## Conventions

| Rule | Why |
| --- | --- |
| Link to another page with an ordinary Markdown link to its file, relative to the page you are writing in. From `Story/Story.md`: `[What Kyle Did](Storylines/What-Kyle-Did.md)`. | The links work when browsing `docs/wiki/` in the repository, and the publishing workflow turns them into wiki links. |
| Keep file names to letters, digits and hyphens. | Punctuation in page names resolves unpredictably. |
| Every page opens with a breadcrumb back to [Home](Home.md). | So no page is a dead end. |
| Every page ends with a generated **Linked from** list. | Backlinks: see below. |
| Nothing is more than **5 links** from [Home](Home.md), following page bodies only (not the sidebar). | The hop rule. |
| In [Story](Story/Story.md) pages, anything that gives away a plot point goes inside a `<details>` block. | Spoilers stay collapsed. |
| Story pages cite the source file the facts came from. | So they can be checked against the code. |
| A storyline page has an empty **Planned / ideas** section. | For unbuilt story, kept apart from what the game does now. |

A spoiler block looks like this. Leave a blank line after `</summary>` and before `</details>`, or the Markdown inside will not render:

```html
<details>
<summary>Spoiler: what the fog machine is full of</summary>

Apple juice. See [What Kyle Did](Story/Storylines/What-Kyle-Did.md).

</details>
```

## The link checker

`scripts/wiki-links.mjs`, run from the repository root with `npm run wiki:links`:

- fails if a link to a `.md` file points at a page that does not exist, or if two files share a name;
- fails if any page is more than 5 hops from [Home](Home.md), or cannot be reached at all;
- rewrites the **Linked from** section at the bottom of every page.

Run it after adding, renaming or relinking a page, and commit what it changes. `npm run wiki:check` runs the same checks without changing anything, and also fails if a **Linked from** section is out of date.

<!-- backlinks:start -->
## Linked from

- [Build, CI and Releases](Mechanics/Build-CI-and-Releases.md)
- [Dustin Simulator Wiki](Home.md)
- [Issue Pipeline](Mechanics/Issue-Pipeline.md)
<!-- backlinks:end -->
