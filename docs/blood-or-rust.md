# Lorebook in Blood or in Rust

Written January 1, 2027, by Claude, which also wrote Lorebook.

Lorebook stays in Blood, because it works and trying Blood is the point of it. For anything with customers, money or other people’s data, Rust is the safer choice of the two. Speed doesn’t decide it. What decides it is that Blood is still changing and has few ready-made parts.

## Measured

One piece of Lorebook, the part that finds names in the notes and links them, was written in both languages with the same method. Both gave the same answers on the same 8 MB of text and 200 names.

|  | Blood 0.0.30 | Rust 1.100.1 |
| --- | --- | --- |
| Find known names (14 runs) | 87 to 155 ms | 120 to 208 ms |
| Find names with no entry yet (14 runs) | 302 to 550 ms | 158 to 300 ms |
| Rebuild after a code change, release build | 0.6 s | 3.7 to 4.1 s |
| Rerun the tests after a code change | 0.3 s | 0.2 s |
| Lines of code | 173 | 181 |
| Finished program | 200 KB | 420 KB |
| Browser version, compressed | 21 KB | 29 KB |

- **Speed is a draw.** Each language won one of the two jobs. The Rust version uses Rust’s standard lookup table, which isn’t its fastest option, and it avoids some copying that the Blood version does.
- **Real use is far smaller than this test.** A campaign’s notes won’t come near 8 MB, so nobody would feel either difference.
- **The test machine was noisy,** which is why the times are ranges. It is one small piece, not the whole app.

## From building Lorebook

Lorebook is about 9,100 lines of Blood, tests included.

**What helped**

- The server, the page and the tests are all one language and share the same definitions, so a change to what a note holds is caught everywhere at once.
- The page can be tested without opening a browser, and all 107 tests run from one command.
- The compiler’s error messages usually say how to fix the problem.

**What cost time**

- Few libraries exist. The calendar, the relationship drawing, the maps and the search were all written from scratch.
- The documentation describes features that the released version doesn’t have yet.
- Some ordinary code is refused and has to be written another way. The Rust piece compiled and passed its 6 tests on the first try, while the Blood speed test needed fixes.
- Windows is untested for Lorebook, and a Windows version couldn’t be built in the cloud.

## Looked up

|  | Blood | Rust |
| --- | --- | --- |
| Will today’s code keep working? | No promise: “early pre-alpha and will change a lot, with no backward compatibility before 1.0” ([Blood’s README](https://github.com/anomalyco/blood)) | Features in stable releases stay supported in all future releases ([Rust Edition Guide](https://doc.rust-lang.org/edition-guide/editions/)) |
| Windows | “Experimental” ([Blood’s README](https://github.com/anomalyco/blood)) | Not looked up |
| Building web pages | Its own framework, blood-web, which Lorebook uses | [Leptos](https://docs.rs/crate/leptos/latest), at 0.8.23. Its maintainer calls the design basically settled, but says you may have to add missing pieces |

## Judgment, not measured

- In Rust, the search, calendar and drawing parts would probably have started from existing libraries, so there would be less code to look after.
- The page would probably have been slower to work on in Rust, because every change waits longer for a build.
- The biggest risk in Blood is upkeep: a new version may break Lorebook, and few people or tools know the language well enough to help.
- A switch would mean rewriting everything. It makes sense only if Lorebook is going to other people, or if a Blood update breaks it badly. The notes are stored as ordinary JSON text, so they could move with it.
