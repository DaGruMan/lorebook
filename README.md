# Lorebook

A private campaign notebook for a game master, written in [Blood](https://github.com/anomalyco/blood) 0.0.30 as a
trial of the language. It keeps people, places, factions, events, lore, loose threads and session notes, links them
by reading the text, and rolls encounters out of them. Initiative stays in D&D Beyond.

## Run it

You need Blood 0.0.30 and Clang 16 or newer. On Windows you also need the Visual Studio C++ build tools; Blood calls
its Windows support experimental, and Lorebook has not been run there yet.

- **Windows:** double-click `Start Lorebook.cmd`. The first start builds the program.
- **Mac or Linux:** `blood build lorebook.main --release -o lorebook && ./lorebook`

Then open <http://127.0.0.1:3400>. It listens on your own computer only, and has no login.

## Your campaign

Everything is in `data/campaign.json`, which is plain text. Each day's first change copies the old file to
`data/backups`. A damaged file is never saved over. To move elsewhere, take that file, or use Files in the app for Markdown.

## Claude

"Write it up", "Ask" and "Check" use Claude Code if `claude` is installed and signed in on the computer, with all its
tools switched off. They send your notes, or the most relevant 90 KB of them, to Claude. Everything else works without
it, and Copy prompt gives you the same text to paste into a chat. Set `LOREBOOK_CLAUDE` to use a program elsewhere.

## The code

| File | What it does |
|---|---|
| `src/model.blood` | What a campaign is, and the rules for changing one |
| `src/links.blood` | Finds who and what each entry mentions |
| `src/forge.blood`, `src/tables.blood` | Rolls encounters; the stock phrases are in `tables` |
| `src/ask.blood` | Builds prompts and runs Claude |
| `src/store.blood`, `src/server.blood` | The file on disk, and the web server |
| `web/` | The page: plain HTML, CSS and JavaScript |

`blood test` runs the tests. Blood has no backward compatibility before 1.0, so the version is pinned in `package.blood`.

Fonts: Spectral and Cormorant Garamond, under the licence in `web/fonts/LICENSE.txt`.
