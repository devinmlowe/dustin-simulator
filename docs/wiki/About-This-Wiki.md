[[Home]]

# About This Wiki

How this wiki is written, published and checked.

## Where it lives

- The source is `docs/wiki/` in the repository. A workflow publishes it to the GitHub wiki, so **edit the files in the repository** through a pull request. Edits made in the wiki's web editor will be overwritten.
- Folders (`How-to-Play/`, `Mechanics/`, `Story/`) are only for tidiness in the repository. The wiki finds a page by its file name wherever it is, so **every file name must be unique** across all folders.
- A wiki-only pull request should be titled `docs: ...` so it does not cut a game release (see [[Build CI and Releases]]).

## Conventions

| Rule | Why |
| --- | --- |
| Link with `[[Page Name]]` or `[[shown text\|Page Name]]`. A space in the name stands for a hyphen in the file name. | GitHub wiki syntax. These links work on the wiki, not when browsing `docs/wiki/` in the repository. |
| Keep file names to letters, digits and hyphens. | Punctuation in page names resolves unpredictably. |
| Every page opens with a breadcrumb back to [[Home]]. | So no page is a dead end. |
| Every page ends with a generated **Linked from** list. | Backlinks: see below. |
| Nothing is more than **5 links** from [[Home]], following page bodies only (not the sidebar). | The hop rule. |
| In [[Story]] pages, anything that gives away a plot point goes inside a `<details>` block. | Spoilers stay collapsed. |
| Story pages cite the source file the facts came from. | So they can be checked against the code. |
| A storyline page has an empty **Planned / ideas** section. | For unbuilt story, kept apart from what the game does now. |

A spoiler block looks like this. Leave a blank line after `</summary>` and before `</details>`, or the Markdown inside will not render:

```html
<details>
<summary>Spoiler: what the fog machine is full of</summary>

Apple juice. See [[What Kyle Did]].

</details>
```

## The link checker

`scripts/wiki-links.mjs` (run with `node scripts/wiki-links.mjs` from the repository root):

- fails if a `[[link]]` points at a page that does not exist, or if two files share a name;
- fails if any page is more than 5 hops from [[Home]], or cannot be reached at all;
- rewrites the **Linked from** section at the bottom of every page.

Run it after adding or renaming a page, and commit what it changes.

<!-- backlinks:start -->
## Linked from

- [[Build CI and Releases]]
- [[Home]]
<!-- backlinks:end -->
