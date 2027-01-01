# srd

The 330 creatures of the SRD 5.2.1 as stat blocks, and the names and rarities of 308 magic items, for
[`tabletop`](../tabletop/README.md).

```blood
let .Some(lich) = srd.creature("Lich") else { return }
let hard = lich.cr.text()               // "21"
let list = srd.listings()               // the name, kind, rating and experience of every creature
let loot = srd.items()                  // for tabletop.hoard
```

`creatures()` and `listings()` read all 330 stat blocks, so keep what they give. The text adds about 350 KB to your
program.

Not here: spells, classes, equipment, and the text of the magic items. Artifacts and spell scrolls are left out of
`items()`. Creatures that only a spell brings are left out too.

## License and credit

The code is under the MIT license. **The stat blocks and item names are under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode), not MIT.** You may use them, also in something you sell,
if you show this text, which is in `srd.CREDIT`:

> This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available
> at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International
> License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

Changes from the SRD: the layout is plain text, with straight quotes and plain hyphens. Four misprints are corrected, because
they contradict the SRD's own tables: the archmage's experience, the passive initiative of the gray ooze and the invisible
stalker, and the sign of a young white dragon's Intelligence save. Magic items that come in several strengths have an entry
for each.

The text was converted from [5.5e_SRD_5.2.1](https://github.com/JHerrin00/5.5e_SRD_5.2.1), which was made from the PDF.
The ability scores, saves, AC, hit points, ratings and the numbers in each action were compared with a second conversion,
[srd-5.2.1](https://github.com/bankenichi/srd-5.2.1).

This is an unofficial library, compatible with fifth edition.
