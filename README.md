# Lorebook

A private campaign notebook for a game master, written in [Blood](https://github.com/anomalyco/blood) 0.0.30 as a
trial of the language. It keeps people, places, factions, events, lore, loose threads and session notes, links them
by reading the text, and rolls encounters out of them. Initiative stays in D&D Beyond.

## Run it

You need Blood 0.0.30, and Clang 16 or newer with its `wasm-ld`. On Windows you also need the Visual Studio C++ build
tools; Blood calls its Windows support experimental, and Lorebook has not been run there yet.

- **Windows:** double-click `Start Lorebook.cmd`. The first start builds the program.
- **Mac or Linux:** `./build.sh && ./lorebook`

Then open <http://127.0.0.1:3400>. It listens on your own computer only, and has no login.

To run it on a Linux server instead, behind a password, see [`deploy/`](deploy/README.md).

## Your campaign

Everything is in `data/campaign.json`, which is plain text. Each day's first change copies the old file to
`data/backups`. A damaged file is never saved over. To move elsewhere, take that file, or use Files in the app for Markdown.

## Claude

"Write it up", "Ask" and "Check" use Claude Code if `claude` is installed and signed in on the computer, with all its
tools switched off. They send your notes, or the most relevant 90 KB of them, to Claude. Everything else works without
it, and Copy prompt gives you the same text to paste into a chat. Set `LOREBOOK_CLAUDE` to use a program elsewhere, or to `off`.

## The code

Everything is Blood, including the page, which runs in the browser as WebAssembly through
[blood-web](https://github.com/anomalyco/blood-web). The only JavaScript is the framework's own.

| Folder | What it is |
|---|---|
| `book/` | What a campaign is: its rules, links, encounter forge and prompts. The server and the page share it |
| `page/` | The page: state, what each action does, and what is drawn. `page/wasm` is its way into the browser |
| `server/` | The file on disk, the web server, and running Claude |
| `libs/mentions` | Library: finds known names in a text, and names nobody has recorded yet |
| `libs/drafts` | Library: saves while someone types, one save at a time, and tries again after a failure |
| `deploy/` | Running it on a server: the locked-down service, the web server in front, and removing it again |
| `web/` | Styles, fonts and the sample campaign |

`blood test` runs all the tests, the page's included, without a browser. Blood and blood-web both break things between
versions, so both are pinned.

### Using the libraries elsewhere

Each is a package of its own. Add one to a `package.blood` with the commit you want:

```blood
Dep { name: "mentions", source: .Git { url: "https://github.com/edgrussing/lorebook.git", rev: "<commit>", path: "libs/mentions" } }
```

```blood
let names = mentions.Index.new()
names.add("Mara Vell", 1)
names.add("The Salt Crown", 2)
let hits = names.scan("Mara Vell slept at the salt crown.")         // owners 1 and 2, once each
let new = mentions.unknown("Lady Corwen Ash arrived.", ["Mara"], 8) // ["Lady Corwen Ash"]
```

`drafts` works with any blood-web page. `libs/drafts/drafts_tests.blood` holds a complete small page that uses it.

## License

MIT, see `LICENSE`. The fonts, Spectral and Cormorant Garamond, have their own license in `web/fonts/LICENSE.txt`.
