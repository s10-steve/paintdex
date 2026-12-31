# Paint data

This folder is the open, community-maintained source of truth for Paintdex. Each
file is a JSON array of paint records for one brand:

- `warhammer.json` — Warhammer, formerly Citadel Colour (Games Workshop),
  including Tone Pro. The paints sold as Citadel keep their `citadel-*` ids —
  see "Ids outlive brand names" below
- `vallejo.json` — Vallejo
- `ak-interactive.json` — AK Interactive (incl. Real Colors)
- `army-painter.json` — The Army Painter (Warpaints, Speedpaint, …)
- `duncan-rhodes.json` — Duncan Rhodes Painting Academy
- `green-stuff-world.json` — Green Stuff World
- `liquitex.json` — Liquitex
- `mig.json` — AMMO by Mig Jimenez (incl. ATOM)
- `p3.json` — Privateer Press Formula P3
- `pro-acryl.json` — Pro Acryl, by Monument Hobbies
- `scale-75.json` — Scale 75
- `tamiya.json` — Tamiya

## Record schema

```jsonc
{
  "id": "citadel-abaddon-black", // unique slug: <brand-slug>-<name-slug>
  "name": "Abaddon Black", // display name
  "brand": "Warhammer", // brand name
  "range": "Base", // the product-line heading its page shows
  "ranges": ["Real Colors - Air", "Real Colors - WWII"], // OPTIONAL: every heading, if >1
  "type": "opaque", // what the paint does (see below)
  "hex": "#231F20", // uppercase #RRGGBB
  "code": null, // OPTIONAL manufacturer code, or null
  "oldCode": "RC001", // OPTIONAL code before the brand renumbered it; search and imports accept it
  "discontinued": false,
  "metallic": true, // OPTIONAL: metallic finish (absent = false)
}
```

**`type`** says what the paint *does*, comparably across brands:

| type | for |
|---|---|
| `opaque` | an ordinary covering paint — base, layer, dry, most airbrush and spray colours |
| `contrast` | a one-coat paint that shades as it colours (Contrast, Speedpaint, Xpress Color) |
| `wash` | a wash or shade, including enamel panel-line washes |
| `glaze` | a transparent colour, including "Clear …" paints |
| `ink` | an ink |
| `primer` | a primer, pot or can |
| `varnish` | a varnish (Ardcoat, Munitorum Varnish, gloss/matt/satin) |
| `medium` | a thinner, retarder or mixing medium (Lahmian Medium) |
| `technical` | a texture or effect (Astrogranite, crackle, mud, blood) |

A brand's own product line ("Base", "Layer", "Tone Pro") is `range`, not
`type`. A name is a poor guide: "Medium Blue" and "Basic Skin Tone" are
`opaque`.

**`metallic`** marks a metallic finish, and is the only place a metallic is
marked: some brands ship a dedicated metallic line, others file golds and
silvers among their ordinary colours, and Scale 75's Metal N Alchemy mixes
both. If a metallic paint isn't flagged (a gold that shows up as "similar" to
flat yellows), add `"metallic": true` and open a PR. Omit the field for
non-metallic paints.

### Ranges (`data/ranges.json`)

What's true of a whole range lives there, not on each paint: how it's
delivered (`format`: `brush`, `airbrush` — sold to spray straight from the
bottle — or `spray`), what binds it (`binder`: `acrylic`, `enamel`, `oil`,
`lacquer`), its product `line`, a URL `slug`, the `defaultType` for new paints,
and `discontinued` when the whole line is off the market. The rare paint that
breaks its range's rule is listed under `exceptions`.

**`ranges[]` may only list headings on one product line.** AK prints the same
Real Colors bottle under "Air" and "WWII", and that's what the field is for. A
paint sold in two lines — Game Color and Game Air, a Tamiya pot and its spray
can — is two different paints, with two records: someone can own one without
the other.

### Rules (enforced by `npm run validate:data`)

- `id` must be a lowercase slug (`a-z`, `0-9`, `-`) and unique across **all**
  files.
- `hex` must be uppercase `#RRGGBB`.
- No two paints may share the same `brand` + `name` + `hex` + `range`.
- `type` must be one of the values above.
- Every paint's range has an entry in `data/ranges.json`, and every entry has
  a paint.
- A paint's `ranges[]` all sit on one product line.
- A paint in a discontinued range is marked `discontinued`.

### Ids outlive brand names

An id is an address — paint pages, saved collections and the example schemes
all point at one — so it is never changed to follow a rebrand. When Games
Workshop dropped the Citadel name, those paints became `"brand": "Warhammer"`
and kept their `citadel-*` ids; paints launched since (Tone Pro) get
`warhammer-*` ones. The `<brand-slug>-<name-slug>` rule is for minting new ids,
not for checking old ones.

## Sources (`data/sources.json`)

Which official chart each range has been checked against. A range that isn't
listed has no source yet: its data came from the community import below.

- `url`, `version` and `sha256` identify the exact file. If the brand's file no
  longer has that fingerprint, the chart has changed and needs checking again.
  A `null` is something we don't have, such as a public link.
- `checked` is the day the paints were compared with it.
- `ranges` lists what the chart covers. **`validated`** means the paint list,
  codes and names agree with the chart, allowing for its abbreviations.
  **`partial`** means something is still open, and its `note` says what.

Neither status says anything about colours. A printed chart is only
approximate, and Vallejo's own Game Color and Game Air charts print the same
paints in visibly different shades, so change a hex only when it's clearly
wrong.

**Don't commit the charts themselves.** They're the brands' copyright and this
repo is public.

## How to fix or add a paint

1. Edit the relevant JSON file (or add a new object to the array). A paint in
   a range that isn't in `data/ranges.json` yet needs an entry there too.
2. Run `npm run validate:data` to check your change.
3. Open a pull request. CI runs the same validation.

Keeping the files alphabetically sorted by name is nice but not required.

## Attribution & licensing

The initial data was imported from
[`Arcturus5404/miniature-paints`](https://github.com/Arcturus5404/miniature-paints),
licensed under the MIT License (© 2022 Rick Fleuren / the Miniature Painter Pro
team). The import step lives in
[`scripts/import-source.mjs`](../../scripts/import-source.mjs).

All 61 Warhammer Contrast hexes are sampled from Games Workshop's official
[Warhammer Colour chart](https://images.ctfassets.net/ur4mtvpiojcu/2c4LUxfCxdfRyH9EP4J071/882fe0bd96dca477e43263e90e68a71f/LPB_P-25-WHColourChat.jpg).
That includes the 24 from the 2022 expansion that upstream lacks. Each swatch
there is a flat colour that fades to shadow over its right third, so every
paint was read from the same spot: a 9×9 median at 80% across and 92% down.
Further right, dark paints like Garaghak's Sewer come out almost black; further
left, the colour is the pale over-white tone that v0.17.0 briefly used and that
read far too light in the scheme designer. A re-import would bring back
upstream's older Contrast values and drop the 2022 paints.

The 180 Mig ATOM hexes are sampled from the product artwork embedded in AMMO's
[ATOM user guide](https://www.migjimenez.com/img/cms/PDF/acrylic-colors-conversion-chart.pdf)
(October 2024, pages 7–9): the median over each paint's round swatch. Three
things to know before correcting one:

- The images are tagged Adobe RGB, but the values are used as they are. Read
  that way, the paints the guide pairs with an existing AMMO acrylic land much
  nearer to it (median Lab distance 8, against 13 after converting to sRGB).
- Metallic swatches are shaded to look shiny, so their medians are rougher.
- Sand Yellow and Mustard share one swatch colour in the guide, as do Zinc
  Chromate Green and Hellgrün / Chromate Green.

Names follow AMMO's shop without the FS numbers. "Phtalo", "Fucsia" and
"Schwartzgrün" are spelled correctly here so a search finds them. Upstream has
no ATOM paints, so a re-import would drop them.

The 219 Pro Acryl hexes are sampled from Monument Hobbies' own Swatch List PDF
(December 2026): the median of a ring just inside each swatch's edge, clear of
the names and the big S, G, M, T, P and W letters. Things to know before
correcting one:

- The PDF's colours are CMYK, so they depend on the converter. These come from
  PDFium, which shows what Chrome does. Poppler gives slightly different ones.
- 1-Step swatches fade from light to dark, so each hex is about halfway between.
- Basing Textures are photos, so theirs is an average.
- The chart prints some paints in exactly the same colour: the three titanium
  whites, Coal Black and Carbon Black, Transparent Black and the Black primer,
  and three primers with the paint they're named after (Black Brown, Dark Camo
  Green, Dark Neutral Grey).

Codes are the ones on the chart; shops put "MPA-" and similar in front.
"Pthalo" is spelled correctly here so a search finds it, and "Dark Sea Ben" is
the paint's real name. The chart's eight Weathering Pigments are left out: they
are dry powders, not paints. Upstream's data isn't imported for this brand.

The 72 Vallejo Squidmar Color hexes are sampled from the colour chart in
Vallejo's launch brochure (September 2026), read with PDFium. The swatches are
flat, except the seven metallics: those have a highlight down the middle, so
theirs is the median over the whole swatch. The copy we used is on a retailer's
site, because Vallejo's own chart (CC346) wasn't reachable. The eight auxiliary
products on the chart (mediums, thinner, varnishes, liquid mask) are left out:
they have no colour. Upstream has no Squidmar Color paints, so a re-import would drop them.

The 55 Liquitex Professional Acrylic Ink hexes are sampled from the painted
swatches on Liquitex's UK shop (December 2026): the median of everything darker
than the paper. Names and codes come from its Acrylic Ink leaflet. Things to know
before correcting one:

- The swatches are washes that run from pale to nearly black, so a hex is a
  middle value. The leaflet's chart is flat colour and often quite different
  (it prints Purple as lavender and Sepia as red-brown).
- The shop shows the Red Shade picture for Phthalocyanine Blue Green Shade, so
  that one uses the leaflet's colour.
- The shop titles 224 "Hooker's Green Deep Hue Permanent", but its own product
  label, the leaflet and Heavy Body's 224 all say "Hue Permanent".

83 of the 105 Heavy Body hexes come from the same shop's swatches (December 2026):
the median of the flat middle of each smear, clear of its shine and shadow. At
least 11 of the imported values were nearly white. The 22 that were
already within ΔE 5 were left, which keeps Titanium White from picking up the
photo's shading. A re-import would undo this.

The 11 Heavy Body colours upstream lacks (the cadmiums, the cobalts and Transparent
Mixing White) were read from the same swatches the same way.

A colour has the same code in Heavy Body and in ink, so a Liquitex code alone
doesn't name one paint. Upstream has no Liquitex inks, so a re-import would drop
them.

Vallejo's codes, names and ink types were corrected against its own charts (see
`data/sources.json`): 53 missing codes, eight names, 12 Game Color inks and a
second copy of Viking Grey. 13 paints that were on the charts but not here were
added, and 62 that had left them were marked discontinued. The old Game Air
Dwarf Skin (72.741) moved to `Game Air (old formula)`. Upstream still has the old
values, so a re-import would undo all of this.

AK Interactive was checked against its 2026 catalogue (see `data/sources.json`).
Real Colors was renumbered there: `code` is the new RC801 to RC980 number and
`oldCode` the one on 10 ml bottles. Paints with no match in the new numbering,
and the AFV, Air, Figures, General and Naval ranges that 3rd Gen replaced, are
marked discontinued. AK751 stays because AK still sells it in a weathering set.
Colours come from the product photos on AK's shop, which wins where the two
disagree. The exceptions are 3rd Gen Air, whose shop photos are far darker than
AK's own Real Colors versions, and the clears, varnishes, mediums and effects,
whose photos aren't one colour. 3rd Gen metallics are the average of a gradient.
"Russet Shadow" (AK11277) keeps its newer name, though the catalogue prints the
old one. A re-import would undo all of this.

Vallejo prints its metallics as gradients with a white highlight. The Liquid Gold
and Game Color ones had been sampled on that highlight and were nearly white;
they now use the edge of the swatch, which is what Model Air's already matched.
Mecha Color's Metallic Blue and Model Air's Underside Blue "Faded" were a
different colour from the chart and were resampled too. Mecha Color's Magenta
(69.010) was left red: the 2021 chart prints it purple-pink, but Vallejo's own
product page shows red and shops show both. Smaller
differences were left, because the charts don't agree with each other that
closely. Metal Color's hexes average the whole gradient: Copper and Gold had lost
their colour that way and use the edge now, while the greys were left as they are.

73.300 and 73.301 aren't on the Game Color chart either, but they're the 200 ml
bottles of Sepia and Black Wash and shops still sell them, so they aren't marked.

Duncan Rhodes was checked against the brand's three Two Thin Coats charts: 12
names corrected (upstream had them cut short or misread, such as "Merald Green"),
ten metallics marked, and four Wave 3 washes resampled from the edge of their
swatch, because they'd been read on its white highlight. Upstream still has the
old values.

Warhammer was checked against the same official chart as Contrast: 11 names
corrected, 45 paints missing from it marked discontinued (33 Air, eight Dry, four
Glaze), and four metallic flags fixed. The print is muted
(Corax White comes out grey), so outside Contrast the colours were checked against
the pictures on Warhammer's shop instead. Those are flat, except that shades run
down to full strength at the bottom, Contrast is solid on the left and metallics
fade from a dark edge to a white centre. Most of ours already matched, so only the
eight that were clearly off changed. Contrast stayed as it was: the shop's version
is about what v0.17.0 used. The shop's Sybarite Green looks like the wrong picture.
White Scar spray was added, and five more paints the shop doesn't sell were marked
discontinued. A re-import would bring back upstream's names and those colours.

Hex values are approximate and derived from manufacturer/community sources — the
whole point of keeping them here as open data is that anyone can correct them.

Brand, product and faction names are trademarks of their respective owners.
Paintdex is not affiliated with any paint manufacturer or game publisher.
