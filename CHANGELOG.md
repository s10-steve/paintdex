# Changelog

All notable changes to Paintdex are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.34.0] - 2026-12-31

### Added

- **The 11 Liquitex Heavy Body colours we were missing**, so all 116 are now here: five
  cadmiums, Cobalt Blue, Cobalt Blue Hue, Cobalt Green, Cobalt Teal, Cobalt Turquoise and
  Transparent Mixing White. Colours are read from Liquitex's own shop. Transparent Mixing
  White shows as off-white, but it's made for lightening mixes, not for covering.

## [0.33.1] - 2026-12-31

### Fixed

- **83 Liquitex Heavy Body colours match the official shop.** At least 11 were nearly
  white, including Burnt Umber, Payne's Gray and Dioxazine Purple, and many others were
  duller than the paint. The other 22 already agreed and stay as they were. Colour
  matches for these paints will change. Schemes you've already saved keep the old
  colour until you add the paint again.

## [0.33.0] - 2026-12-31

### Added

- **Liquitex Professional Acrylic Ink**, all 55 colours, with codes. The colours are read
  from the painted swatches on Liquitex's own shop. Inks look darker straight from the
  bottle and paler thinned over white, so take each one as a middle value.
  Phthalocyanine Blue Green Shade comes from Liquitex's printed chart instead, because
  the shop shows the wrong picture for it.

### Fixed

- **A paint in a scheme is matched within its own range first.** Liquitex uses one number
  per colour, so its Heavy Body and ink Titanium White share a name and a code, and
  the owned and wishlist buttons could have picked the wrong one. Importing a list uses the
  range the same way.

## [0.32.0] - 2026-12-31

### Added

- **Warhammer's White Scar spray**, which we were missing.

### Changed

- **Five more Warhammer paints are marked discontinued**, because Warhammer's shop
  no longer lists them: Corax White spray, Munitorum Varnish, Armageddon Dunes,
  Astrogranite Debris and Stirland Battlemire. They're hidden from browsing unless
  you ask for discontinued paints, and stay in your lists and schemes.

### Fixed

- **Eight Warhammer colours match the official shop.** Jokaero Orange is a darker,
  redder orange, Armageddon Dust is a pale sand and Valhallan Blizzard is white. The
  others are Barak-Nar Burgundy, Gal Vorbak Red, Zamesi Desert, Astrogranite and
  Stirland Mud. Colour matches for these paints will change. We compared the rest of
  the range too, and most of it already matched. Contrast paints stay as they were,
  because the shop's lighter versions read too pale in the scheme designer.

## [0.31.2] - 2026-12-30

### Changed

- **45 Warhammer paints are now marked discontinued:** 33 Air, eight Dry and the four
  Glazes. Games Workshop doesn't publish a list of retired paints, so this is based on
  their absence from its colour chart. They're hidden from browsing unless you ask
  for discontinued paints, and stay in your lists and schemes.

### Fixed

- **11 Warhammer names match the official chart**, such as Bugman's Glow, Catachan
  Flesh, Casandora Yellow and Trollslayer Orange. In an older saved scheme, these
  paints may lose their owned and wishlist buttons until you add them again.
- **Steel Legion Drab is no longer listed as a metallic**, and the Dry paints Golden
  Griffon and Sigmarite now are.

## [0.31.1] - 2026-12-29

### Fixed

- **471 AK Interactive paints now use the colours on AK's own shop.** AK's catalogue
  and its shop disagree, so this settles on the shop, for every 3rd Gen range but
  Air and for Real Colors. Many changes are slight, but some are big: French Army
  Grey-Blue was dark green, and Pastel Blue was a pale green. Colour matches for
  these paints will change.
- **3rd Gen metallics are closer to the real thing.** AK shows them as a gradient,
  and we now use its average, so Metallic Blue is blue instead of grey. A flat
  colour still can't show the shine.
- 3rd Gen Air keeps the catalogue's colours, because the shop's photos of that range
  don't look right: its WWI German Lilac is dark brown.

## [0.31.0] - 2026-12-29

### Added

- **32 AK Interactive paints that were missing**, checked against AK's 2026
  catalogue: the 24 car and motorbike colours in the new Real Colors Civil range,
  the Real Colors Aotake, and seven from 3rd Gen: Purple, Cork, Metallic Green and
  the Blood, Viscera, Chipping and Frost effects. The metallic, pearl and effects
  colours are approximate, since a flat colour can't show the finish.
- **AK's new Real Colors codes.** AK renumbered the range when it moved to 18 ml
  bottles, so Flat Black went from RC001 to RC804. 155 paints now show the new
  code. The old one still works in search, in list imports and in saved schemes,
  and each paint's page shows both.

### Changed

- **488 AK paints are now marked discontinued.** These are the older AFV, Air,
  Figures, General and Naval paints that 3rd Gen replaced, and 96 Real Colors that
  aren't in the new numbering. AK doesn't publish a list of retired paints, so this
  is based on their absence from its catalogue. They're hidden from browsing unless
  you ask for discontinued paints, and stay in your lists and schemes.

### Fixed

- **28 Real Colors have AK's current colours.** They were clearly different from the
  swatches in AK's catalogue and shop, such as British Desert Pink, which was bright
  orange. If you match colours against these, the results will change.
- **All ten Color Punch paints match AK's shop.** They were slightly dull, so Beast
  Brown is a little redder and Slime Green a little brighter.
- **More than 400 AK paint names tidied up.** "Raf Dark Earth" is now "RAF Dark
  Earth", "Ral 7009" is "RAL 7009", and the bottle size is gone from the end of the
  Real Colors names. In an older saved scheme, a paint whose name lost its bottle
  size may lose its owned and wishlist buttons until you add it again.

## [0.30.1] - 2026-12-29

### Fixed

- **12 Duncan Rhodes paint names corrected**, checked against the brand's own Two
  Thin Coats charts. Several had been cut short, so Emerald Green was "Merald
  Green" and Fur Cloak was "Ur Cloak", and searching for the real name didn't find
  them. Wave 3's Matt Varnish is now Satin Varnish, which is what was released.
  In a saved scheme, a renamed paint may lose its owned and wishlist buttons until
  you add it again.
- **Four Wave 3 washes show their real colours.** Smoke Grey, Hazard Yellow, Aztec
  Turquoise and Bone Wash were far too pale, because they'd been read from the
  white middle of the chart's swatch.
- **Ten Duncan Rhodes metallics are now marked as metallic**, including Mythril
  Blade and Scarab Red, so the metallic filter finds them.

## [0.30.0] - 2026-12-29

### Added

- **Vallejo Squidmar Color.** All 72 paints in the range Vallejo released with
  Squidmar Miniatures in October 2026: 48 acrylics, 7 metallics, 5 fluorescents
  and 12 inks, with their product codes. The colours come from Vallejo's launch
  brochure, so treat them as a close guide, above all for the metallics and
  fluorescents, which print can't show properly. The mediums, thinner and
  varnishes sold alongside aren't included.

### Fixed

- **Paint search ignores accents.** Typing "mork blue" finds Mörk Blue, and
  "dunkelgrun" finds Dunkelgrün.

## [0.29.1] - 2026-12-29

### Fixed

- **Vallejo's Liquid Gold and Game Color metallics have their real colours.** All
  17 were nearly white, because they'd been read from the shiny highlight on
  Vallejo's chart. Copper is copper again, and colour matches for them now make
  sense. A flat colour still can't show the shine.
- **Metal Color's Copper and Gold look like copper and gold.** They were close to
  grey, for much the same reason.
- **Two other Vallejo colours corrected:** Mecha Color's Metallic Blue and Model
  Air's Underside Blue "Faded".
- **Eight Vallejo paints are now marked as metallic**, including Tinny Tin and
  Model Air's Signal Red (Metallic), so the metallic filter finds them.

## [0.29.0] - 2026-12-29

### Added

- **13 Vallejo paints we were missing.** Model Color gains Faded Red, Light Pink,
  Light Blue Green, Light Emerald, Pacific Green, Bright Green, Old Wood and
  Desert Tan. Game Air gains Dark Green and Neutral Grey, Game Color gains its
  Black Ink, and Surface Primer gains Sun Yellow and Chainmail Silver.

### Changed

- **62 Vallejo paints are now marked as discontinued.** They've gone from
  Vallejo's current charts: the old Model Color glazes, fluorescents and most of
  the transparents, Game Color's Heavy colours and old effects, and about twenty
  ordinary colours such as Dwarf Skin and Ultramarine. They no longer turn up in
  browsing or colour matches unless you include discontinued paints. Any you own
  stay in *My paints*, and saved schemes keep them.
- **Game Air's old Dwarf Skin has moved to Game Air (old formula)**, with its
  code, 72.741.

## [0.28.2] - 2026-12-29

### Fixed

- **Vallejo codes, names and types, checked against Vallejo's own charts.** We
  went through Model Color, Model Air, Game Color, Xpress Color, Game Air, Mecha
  Color and Metal Color. 53 paints that had no product code now have one, mostly
  in Game Color and Game Air, so you can find them by the number on the bottle.
- **Eight names corrected**, including Fresh Blood (we had "Flesh Blood") and
  Green Rust ("Green Rush"). In a scheme saved before we stored product codes, a
  renamed paint may lose its owned and wishlist buttons until you add it again.
- **12 Game Color inks are now filed as inks.** They were listed as ordinary
  opaque paints. The yellow and violet washes have moved to Game Color Wash.
- **Viking Grey is listed once.** It was in Xpress Color Intense twice, with two
  slightly different colours, and we kept the one closer to Vallejo's chart. If
  you'd marked the other copy as owned or wanted, *My paints* will show it as no
  longer in the catalogue, so remove it and add Viking Grey again.

## [0.28.1] - 2026-12-28

### Fixed

- **The range filter finds every paint in a range.** AK Interactive sells some
  bottles under several ranges, and we only counted each one under its main
  range. Real Colors - Air showed 48 paints when it has 137. The filter now finds
  a paint under every range it's listed in, on the paint list, on a paint's
  alternatives and in *My paints*, so **Search and filter** on a range page now
  shows everything on its chart. Searching by range name finds them all too. A
  paint's card still shows only its main range, so some of the cards you see will name a
  different one. Its own page lists them all.

## [0.28.0] - 2026-12-28

### Added

- **A page for every brand and every range.** Each range has its own paint
  chart, such as [Vallejo Model Color](https://paintdex.app/brands/vallejo/model-color),
  with every colour's name, hex value and product code where we have it. Colours
  are grouped by family and run light to dark, with metallics, mediums and
  varnishes kept separate. Signed in, you can mark paints as owned or wanted
  straight from the chart. The hexes are the same best-effort values as
  everywhere else here, so it won't replace a hand-painted chart.
- **Ways in.** The brand names on the homepage now open that brand's page
  instead of the filtered paint list, and a paint's own page links to its brand
  and range. **Search and filter** on any brand or range page takes you to the
  filtered list. A few AK Interactive paints are sold under several ranges: the
  chart shows them under each one, but the filtered list only counts them under
  their main range.

## [0.27.0] - 2026-12-28

### Added

- **Pro Acryl, by Monument Hobbies**: 219 paints, with their codes.
  That's everything on their current swatch list that's a paint: the standard
  colours, metallics, transparents, the Signature Series, AMP Colors,
  fluorescents, Expert Artist Acrylics, 1-Step, primers, washes and basing
  textures. The weathering pigments are left out because they're dry powders.
  Searching for "Monument" finds them too, and so does importing a list that
  uses that name.
- The colours are read from Monument's own swatch list, so treat them as a close
  guide rather than a match for the paint in the bottle. 1-Step paints are
  printed there as a fade from light to dark, and we show the middle of it. The
  list also prints a few paints in the same colour, such as Coal Black and Carbon
  Black, so those look identical here.

## [0.26.0] - 2026-12-27

### Added

- **Import your paints from a CSV or a pasted list.** If you already keep a
  spreadsheet, or can type a list, you no longer have to add your paints to
  *My paints* one at a time. Choose **Import list or CSV** from the menu there,
  and download the CSV template if you're starting from scratch. Each line needs
  a name and a brand, or the paint's code. Common column headings are recognised,
  and so are other names for the brands, like Citadel or GW.
- **You check the list before anything is saved.** Where a line could be more
  than one paint, such as Vallejo's Black in Model Color and Game Color, you pick
  which. Lines we can't find are listed with the reason. Adding the range or code
  to your list saves most of the picking. Importing a list never removes
  anything, and never moves a paint you own to your wishlist. It reads CSV, not
  Excel files, so save those as CSV first.

## [0.25.0] - 2026-12-25

### Added

- **The whole AMMO ATOM range**: all 180 of Mig Jimenez's newer acrylics, with
  their ATOM codes, including the metallics and the three washable colours. Pick
  Mig, then **ATOM** under range, to see them on their own, or search by code.
  The colours are read from the swatches in AMMO's own colour guide, so treat
  them as a close guide rather than a match for the paint in the bottle. The
  metallics are the roughest. The guide prints the same colour for Sand Yellow
  and Mustard, and for Zinc Chromate Green and Hellgrün, so those pairs look
  identical here too.

## [0.24.0] - 2026-12-24

### Added

- **Warhammer's two Tech Pro mediums.** Blending Medium slows drying so you have
  longer to wet blend, and Shading Medium thins a paint into a wash or glaze.
  Both are made to mix with Tone Pro, so they're listed in that range, though
  the pots say "Tech Pro". You can add them to *My paints* or to a
  mix in a scheme. They're shown near-white, like the other mediums here, so
  tick "thins" in a mix to keep them from paling its colour.

## [0.23.1] - 2026-12-24

### Fixed

- **The gap above a short list in *My paints*.** With only a few paints in a
  list, they sat a long way below the search box. They now start right under it.

## [0.23.0] - 2026-12-24

A tidy-up of every page except the scheme designer, which had its own last time.
Mostly it's less to read, and the thing you came for nearer the top.

### Added

- **Scheme thumbnails.** *My schemes* shows each scheme as a strip of its real
  colours, so you can spot the one you want without reading the names. The first
  three elements get most of the space and it stops at five, so a small accent
  further down a long scheme won't show.
- **Examples when you're signed out.** *My schemes* offers three example schemes
  to open if you don't have an account.
- **A colour wheel on the homepage**, beside the example schemes.

### Changed

- **Browsing starts with the paints.** The heading and introduction are gone,
  the filters sit beside the results, and brand and colour are the two that start
  open. What you've filtered by is listed once, above the paints, with **Clear
  all** next to it. Cards no longer print the hex code; it's on the paint's page.
- **A paint's page fits its details in one card**, and its colour code copies
  with a click. Each alternative says how close it is in words, with the
  colour-difference number beside it.
- **The alternatives plot has less around it.** Switch between hue and saturation
  directly underneath. The paint you last pointed at now stays put below the
  plot, so you can add it to a list; before, it changed as you moved the mouse
  towards it.
- **My schemes is a compact list.** Rename, duplicate, share and delete are in
  each scheme's **⋯** menu, one click further away than they were.
- **My paints shows one list at a time.** Switch between **Owned** and
  **Wishlist** at the top, with the count of each. Import and export moved into
  the **⋯** menu.
- **Add, move and remove buttons on paint cards appear when you point at a
  card**, and always show on a touch screen. A paint you already own or have
  wishlisted is always marked.
- **Shared schemes lead with the colours.** The recipe cards pack together with
  no gaps, and no longer list hex codes.
- **"Wishlist" is the word everywhere**, where some buttons said "Want".
- **A shorter homepage.** Search, an example scheme, sharing and your collection.
  The Tone Pro announcement has gone, as has most of the description of what each
  feature does, so search engines have less to go on there too.
- **The menu marks the page you're on.** The GitHub link moved from the top of
  the page to the bottom.

## [0.22.0] - 2026-12-23

### Added

- **A colour wheel for your scheme.** It sits under the bars in the scheme
  designer and shows where your colours fall, so you can see at a glance
  whether they sit together or pull apart. Switch between **Elements**, with
  one dot for each element's average colour, and **Paints**, with a dot for
  every paint. Elements is easier to read; Paints is where a small contrasting
  colour shows up, like a turquoise patina that averages away into its bronze.
  Point at an element to pick out its paints. The page remembers which view you
  used last. Distance from the middle is stretched so that muted colours spread
  out, so read it as more or less saturated rather than as a measurement.
- **Start from an example.** An empty scheme now offers the example schemes to
  open, next to a box for naming your first element.

### Changed

- **The scheme designer has a clearer layout.** The scheme's name is at the top
  of the page, with the switcher for your other schemes right beside it.
  Everything to do with sharing is behind one **Share** button: the image, the
  public link, and a way to stop sharing. Importing and exporting files moved
  into the **⋯** menu. If you aren't signed in, that menu also has **New
  scheme**, which replaces Reset.
- **Drag paints and elements into order.** Grab a paint by its swatch, or an
  element by the grip beside its name, and drop it where you want it, with a
  mouse or a finger. This replaces the little arrows. From the keyboard, Tab to
  the same handle and press the up or down arrow key. A paint can be dragged
  within its element, not from one element to another.
- **Mixes fold away.** A mixed layer shows its name and ratio on one row, with
  the paints in it a click away. They start folded, so to see which of a mix's
  paints you own you'll need to open it, or check *Your paints*.
- **Paint rows are tidier.** A paint's role used to be shown twice; now it's one
  coloured label that you click to change. Mix, Note and the remove
  button appear when you point at a row, and always show on a touch screen.
- **Less explaining.** The introduction, the captions and the key under the bars
  are gone. "Blend colours" is now a choice between **Banded** and **Blended**.
- **"Add to wishlist" no longer needs the list opened.** The button is on the
  *Your paints* line and says how many paints it will add.

## [0.21.0] - 2026-12-23

### Changed

- **"Your paints for this scheme" now sits under the colour bars.** It used to
  be in the left-hand column of the scheme designer, between the share buttons
  and your paints, where there was already a lot going on. It still starts
  closed, with the owned and to-buy counts on its one line. On a phone it comes
  just after the bars, so it's above the editor rather than inside it. On a
  computer, a long list scrolls together with the bars, so opening it can push
  them out of view until you scroll back up.

## [0.20.0] - 2026-12-23

### Added

- **Product codes now show in the scheme designer and *My paints*.** Makers
  rename paints, but the code on the bottle stays the same, so it's the thing
  to search for when you're buying online. You'll see it next to the maker,
  as in "Vallejo 70.867 · Model Color": on each paint in a scheme and each
  ingredient of a mix, in the designer's paint search, in *Your paints for
  this scheme*, and on both lists in *My paints*. Schemes you saved before we
  stored codes show them too. Shared scheme pages only show codes saved with
  the scheme, so older ones won't have them until a paint is removed and added
  again. We have codes for AK, Liquitex, Mig, Tamiya and Vallejo, and some of
  Army Painter; other brands look as they did.

## [0.19.0] - 2026-12-22

### Fixed

- **Adding a paint from a scheme now picks the right one when two share a
  name.** Vallejo Model Color has two paints called Dark Blue Grey: 70.867 is
  nearly black, 70.904 a pale blue-grey. Adding 70.867 to your wishlist from
  the scheme designer put 70.904 on it instead, and the shopping list made the
  same mistake. The designer now uses the colour in your scheme to tell them
  apart, which also fixes about a dozen other pairs, and works for schemes
  you've already saved. Paints that were added wrongly stay in *My paints*
  until you remove them, because we can't tell which ones you meant.

### Added

- **Schemes now remember a paint's product code.** Makers rename paints, but
  the code on the bottle stays put. When you add Vallejo 70.867 to a scheme we
  now save that code with it, so your wishlist and shopping list keep finding
  the right paint even if its name changes later. It covers AK, Liquitex, Mig,
  Tamiya and Vallejo almost completely, and about a quarter of Army Painter.
  We don't have codes for the other brands, so those still go by name. Paints
  already in your schemes do too, until you remove them and add them again.

## [0.18.0] - 2026-12-22

### Fixed

- **A saved scheme can no longer be overwritten by another one.** With the
  designer open in two tabs, switching back to one tab could re-point it at
  the scheme the other tab had open, and its autosave then wrote its own
  scheme over that one. A published scheme's share link would start showing
  the wrong scheme, and the original was gone. Every save now says which
  version of the scheme it was made from, and the server turns it away if
  that scheme has changed since. So a tab or device that hasn't seen the
  latest copy can't overwrite it, however it got confused. The same check
  closes the older cases too: two tabs on one scheme taking turns to undo
  each other, a rename from *My schemes* being reverted by an open designer,
  and edits made just before closing a tab being pushed over work saved on
  another device since.
- **Switching away from a scheme and back no longer reopens an older copy.**
  The designer remembered the scheme as it was when the page loaded, not as
  last saved.
- **Switching schemes straight after an edit no longer loses it.** The edit is
  saved in the background, and if that fails you're told, and it comes back
  when you reopen the scheme. Closing the tab before it saves still loses it.
- **Clicking out of a search box and straight back in keeps its suggestions
  open.** They used to close a moment after you returned.

### Added

- **Changes from elsewhere are combined where they can be, and you're asked
  where they can't.** Rename a scheme on *My schemes* while editing its
  paints in the designer, and both changes are kept. If the same part was
  changed in two places, nothing is saved until you choose: keep yours, use
  the other, or keep both as separate schemes. Two windows on the same scheme
  now stay in step, without waiting for you to switch tabs.
- **Saved schemes keep a short history**, so if something does go wrong, an
  earlier copy can be restored. There's no button for it yet: for now, a
  restore has to be done by hand on the server.

## [0.17.1] - 2026-12-04

### Fixed

- **Contrast colours now come from Games Workshop's own chart.** In 0.17.0
  we showed every Contrast paint as it looks brushed over white. In the
  scheme designer that was far too light: a Contrast layer read as a pale
  tint rather than the deep colour it gives a model. Now all 61 take their
  colour from GW's official Warhammer Colour chart, read from the same spot
  on every swatch: where the colour has deepened but before it fades to
  shadow. That puts the whole range on one consistent footing. Before
  0.17.0, the older paints mixed near-blacks with much brighter colours.
  Now Dark Angels Green reads as a deep green rather than black, and
  Gryph-Charger Grey as the grey-green on the pot. The trade-off: matches
  between a Contrast paint and another brand's one-coat paint, such as
  Speedpaint or Xpress Color, are looser again, because those are still
  recorded over white.

## [0.17.0] - 2026-12-03

### Added

- **The whole Contrast range: 24 paints we were missing.** We only had the
  original 2019–20 Contrast paints, so nothing from the 2022 expansion
  appeared: Ratling Grime, Bad Moon Yellow, Baal Red, Leviathan Purple,
  Kroxigor Scales, Garaghak's Sewer and the other eighteen. All 61 Contrast
  paints are in now, with their own pages and alternatives, and you can add
  them to your paints. The new Bad Moon Yellow is a separate paint from the
  old Foundation one of the same name.

### Changed

- **Contrast colours now look the way they do on a model.** Our Contrast
  swatches showed the paint as it looks in the pot, much darker than it goes
  on: Basilicanum Grey was almost black and Space Wolves Grey a deep navy. Other
  brands' one-coat paints, like Speedpaint and Xpress Color, are shown as
  they look painted over white, so a Contrast paint rarely came up as a
  match for its nearest Speedpaint. Every Contrast paint now uses
  the over-white colour too, so matches between brands make sense. The cost:
  alternatives for any Contrast paint, and any paint that matched one, have
  shifted. If you have a Contrast paint in a scheme, its bar is now lighter.
- **Hexwraith Flame and Nighthaunt Gloom are filed under Contrast**, where
  Games Workshop moved them in 2022, rather than Technical. They're the same
  paints, so they stay in your collection and schemes.

## [0.16.0] - 2026-09-28

### Added

- **"Your paints for this scheme" in the designer.** Signed in, a new panel
  under the share buttons checks the scheme against your collection. It says
  how many of its paints you own, how many are on your wishlist and how many
  you'd need to buy, and opening it lists them. **Add all to wishlist** puts
  every paint you're missing on your wishlist in one go, ready for the shop.
  For each one you haven't got it shows the closest colour you already own
  *of the same kind* — an opaque paint for an opaque one, a wash for a wash,
  metallic for metallic — with a link to compare it against all of yours, and
  says so when nothing you own is close. Every paint in a mix counts, mediums
  included, so Lahmian Medium turns up when you're out of it. "Same kind"
  also means the same chemistry: an enamel panel-line wash won't be offered
  for an acrylic shade. Custom
  colours, and paints we can no longer find in the catalogue, are listed
  separately, with their own closest match.
- **Show only the paints you own.** Signed in, the filters on the paints page
  and on every paint's alternatives gain a **Your paints** choice: all paints,
  paints I own, or owned plus wishlist. On a paint's page that turns the
  alternatives into "what do I already have that's close to this?", in both
  the list and the plot, and it stays on as you click from paint to paint. It
  lives in the link like the other filters, so a link with it on shows
  whoever opens it *their own* paints — or everything, if they're signed out.
  Your discontinued paints are always included, since you still have them.
  The one cost: with it on, a paint's alternatives take a moment longer to
  appear, because they can't use the list we build in advance.

- **Warhammer Tone Pro is in the database** — all 30 colours in all five
  tones, 150 paints, each on its own page with its closest matches from every
  other brand, so you can see which of them you already have something close
  to. They sit under a new **Tone** type, and tone 1 is always the darkest.
  The homepage carries a short announcement with a strip of the range. The
  colours were read off Games Workshop's launch swatches rather than measured
  from painted samples, so treat them like every other hex here: a close
  guide, open to correction.
- **Army Painter's John Blanche Masterclass paints.** All 40 across the four
  volumes, under their own "John Blanche Masterclass" range: acrylics, washes,
  two metallics, two Speedpaints and the Grim Rust effect, with Army Painter's
  product codes. Colours are sampled from Army Painter's own swatches. The flat
  acrylics come through exactly. The washes, metallics, Speedpaints and Grim
  Rust are shown as textures there, so theirs are an average of the swatch and
  worth correcting if you have the bottle. The Masterclass Banshee Brown is a
  dark brown and nothing like the old Warpaints one of the same name, so both
  are listed.

### Changed

- **Every paint now says what it does.** The Type filter used to speak
  Citadel: Base, Layer, Shade, Dry — and filed 60% of the catalogue, nearly
  every other brand's ordinary paints, as "other", so it told you almost
  nothing about a Vallejo or an AK paint. Now every paint, from every brand, is
  one of **Opaque, Contrast / one-coat, Wash / shade, Glaze, Ink, Primer,
  Varnish, Medium** or **Texture & effect**, so "show me washes" finds Nuln Oil,
  Strong Tone and Vallejo's Wash FX together. We sorted them range by range
  against the makers' own descriptions and reviews, then checked the odd ones
  out by hand — "Medium Blue" is a blue, not a medium. Citadel's Base, Layer and
  Dry are still there under **Range**, where they always were too.
- **Two new filters: Format and Binder.** Format is brush-on, airbrush or spray
  can; Binder is acrylic, enamel, oil or lacquer, for when you're about to put
  an enamel wash over acrylic and want to know what you're working with. Both
  show on each paint's page too, and work on the alternatives and on My paints.
  Links and bookmarks using the old types still work — a link to "shade"
  paints now shows washes, one to "air" shows airbrush paints, and one to
  "layer" shows exactly the Warhammer Layer range it always did.
- **More metallics are marked as metallic** — about 360, up from 160,
  including P3's and Tamiya's, which had none, and plenty of golds and silvers
  in ordinary colour ranges. We added these by name and checked the obvious
  traps ("Bronze Green" isn't metallic), so if one's wrong, tell us.
- **Citadel is now Warhammer.** Games Workshop has dropped the Citadel name
  from its paints, so the brand filter, paint pages and search results say
  Warhammer. Nothing you had stops working: every paint keeps its address, so
  old links and bookmarks still land, a link filtered to Citadel now filters
  to Warhammer, searching "citadel" still finds them, and your owned and
  wishlist paints are untouched. Schemes you saved before the change still
  say Citadel beside those paints — we left them as you made them rather than
  rewriting every saved scheme — but the ✓ and ☆ buttons on them still work.

### Fixed

- **A sign-in that fails now tells you so.** Google could recognise you and
  hand over your account, and then the last step — logging you in to Paintdex
  itself — could fail with nothing on screen: the button still said "Sign in
  as …", clicking it did nothing, and your paints and schemes stayed out of
  reach. That's what happened while our account database was briefly offline.
  Now a red notice appears at the bottom of the page, saying whether the
  sign-in service couldn't be reached (try again in a few minutes) or turned
  the attempt down (try again now). Your saved schemes and paints were never
  at risk.

- **A pot and its airbrush version are now two paints.** Our data had merged
  some paints sold in more than one form into a single entry — Vallejo's Game
  Color and Game Air, a Tamiya pot and its spray can, Army Painter's Warpaints
  and Fanatic Matt White — so adding one to My paints said you owned all of
  them, and the product code shown could belong to a different bottle. They're
  now separate: 104 new paint pages, each with its own code where we know it.
  If you'd added one of these before, it's still in your collection as the
  version its page showed at the time; add the other if you have it too.
- **Vallejo's old Game Air is marked discontinued.** Vallejo reformulated Game
  Air in 2024, and our data had the old bottles (72.7xx) and the new ones
  (76.xxx) under one name. The old formula is now its own range, marked
  discontinued, so it drops out of suggestions unless you ask for
  discontinued paints — and stays in your collection if you own it.
- **AK's aircraft colours are no longer listed as airbrush paints.** AK's "Air"
  ranges are colours for painting aircraft; 276 of them had been filed as
  airbrush-ready paints.

- **My paints no longer sits on "Loading your paints…" forever when your
  collection can't be fetched.** A dropped connection at the wrong moment left
  the page waiting on a load that had already failed, with nothing to press.
  It now says it couldn't load your paints and offers **Try again**.
- **Importing a file with "replace" can no longer empty your collection.** It
  used to clear everything first and then write the file, so a connection that
  dropped in between left you with nothing — or with half the file. Now it
  writes the file first and only then removes the paints the file doesn't
  list, so the worst a failure can do is leave a few extra paints behind. The
  page also re-reads your collection after any import, so what you see is what
  was actually saved even if something went wrong part way.
- **A shared scheme's page and link preview show its current name.** Renaming
  a scheme on My schemes updated the browser tab's title but left the old name
  on the page itself and in the preview image, until the next edit in the
  designer caught it up.
- **A scheme deleted on another device no longer blanks the designer** when
  the connection also drops. The designer notices, tells you, and opens your
  most recent other scheme — but if it couldn't re-fetch the list at that
  moment it used to open an empty scheme and hide all your others from the
  picker until a reload.
- **The share-image studio can't get stuck showing its photo as "busy"** after
  you switch schemes or sign out while a photo is still loading or uploading.
- **Sign-in no longer hangs on a blank header** if your browser can't restore
  your previous session (blocked storage, for instance). It settles as signed
  out, and signing in works as normal.
- **A photo that uploads but can't be linked to your saved scheme now says
  so.** It stayed in the studio, so nothing looked wrong, but it wouldn't show
  on the share page or your other devices. You'll see a notice when you close
  the studio.
- **Pressing Escape while renaming a scheme cancels the rename.** It used to
  save the half-typed name anyway, and Enter could save it twice.
- **Keyboard and screen-reader fixes:**
  - The header's menu and account buttons now close with Escape and return you
    to the button, and they're announced as the lists of links they are — they
    used to call themselves menus without behaving like one. The account
    button is now named after your account rather than read out as a single
    letter.
  - The designer's paint search now works as a proper search-with-suggestions:
    a screen reader announces each paint as you arrow through, and Tab no
    longer lands on results that vanish before you can press them.
  - In the share-image studio, the three image shapes are one stop in the Tab
    order, with the arrow keys moving between them.
  - The designer's blend switch is labelled **Blend colours**. It used to read
    "Banded" or "Blended" depending on its own state, so it announced itself
    by the opposite of what ticking it would do.

## [0.15.0] - 2026-09-19

### Added

- **My paints is now grouped and sorted.** It opens grouped by brand and
  ordered by hue — each maker's paints running round the spectrum, the way
  you'd lay them out on the desk — which reads as a picture of what you own
  rather than the list of words A–Z gave you. Hue is also the sort worth
  knowing about for its edge case: it gathers the greys and blacks together at
  the end rather than scattering them through the colours, because below a
  certain saturation a paint doesn't really have a hue to sort on. Both
  controls sit above the lists: tick boxes to group by brand, range, type or
  colour family — up to two at once, so you can see your Citadel paints split
  by range — and a dropdown for name, hue, saturation or lightness. Whichever
  box you tick first becomes the outer heading, so brand-then-range and
  range-then-brand give you different views of the same paints. Two is the cap
  because three would be a tree rather than a list. All of it is presentation,
  so "Clear all" leaves it alone; none of it is remembered between visits,
  which is the trade-off for keeping the page's state out of the URL.

### Changed

- **The designer's paint list no longer prints a hex code beside every paint.**
  The swatch next to the name is already the colour, so the six characters after
  the brand and range were a second, less readable copy of it — and with mixes,
  notes and collection buttons all sharing that row, they were the least useful
  thing competing for the space. What you lose is copying a hex straight out of
  the editor; the bar visualisation still shows it in the hover tooltip, and the
  paint's own page still lists it.

- **The paint cards on My paints are about a third shorter.** "Move to
  wishlist" and "Remove" were full-width buttons on their own line; they're now
  a ☆/✓ and an ✕ beside the paint, using the same icons as the add buttons
  everywhere else on the site. Long names still get two lines before they
  truncate — more room than before, in fact, since the card no longer spends a
  whole row on buttons — and hovering either icon says what it does. The second
  line is held open whether a name needs it or not, so a shelf of cards is one
  even height instead of stepping up and down as the names get longer.

### Fixed

- **Paints sold under more than one Citadel product line now get their own
  entry per line**, instead of one merged record. Ogryn Camo (Layer + Air),
  Nurgling Green (Layer + Dry) and 69 others like them are genuinely two (or
  three) different pots — different formulation, different price — the same
  way Retributor Armour's base and spray versions already were. Merging them
  meant My Paints couldn't record which one you actually own, and browsing by
  a paint's secondary range (e.g. filtering to "Air") never surfaced it at
  all. The trade-off: the new entries share their original's best-effort hex
  until someone sources the real swatch for each line.

### Security

- **Updated Next.js and the rest of the dependency stack**, clearing six
  advisories including two rated critical in the framework the site is built
  on. Nothing about the site changes for you; it's the kind of housekeeping
  worth recording rather than describing. Dependency bumps don't normally earn
  a changelog entry here — this one does because the fixes were security ones
  and they had been sitting unreleased while every proposed update failed CI
  for the same reason.

## [0.14.0] - 2026-08-08

Paintdex can now remember which paints you actually own — and which ones you
still need to buy — so a colour match tells you whether you can start painting
tonight or need a trip to the shop first.

This release needed a database change, applied before it went live:
`0005-v0.14.0-paint-collection.sql`. It adds the table the whole feature reads
and writes, and the code has no fallback for its absence.

### Added

- **My paints.** Keep track of the paints you own, and the ones you still want
  to buy. Every paint now has ✓ and ☆ buttons — on the browse grid, on its own
  page, and beside each alternative when you're comparing colours — so you can
  add one without losing your place. A paint sits in one list or the other, so
  moving something from the wishlist to the shelf is a single click.
- **The My paints page** (`/my-paints`) shows both lists, and lets you move
  paints between them or take them out. You can search it and filter it by
  brand, type and colour family exactly like the main browse page, except that
  the filters only offer the brands you actually own — no dead ends. Discontinued
  paints stay visible here: this is a record of what you have, not a shopping
  catalogue.
- **Export your collection**, and import it back. It's plain JSON, so it's a
  backup you hold yourself rather than one you have to trust us with. Importing
  merges into what's already there by default; replacing it wholesale is offered
  as the other branch of the same prompt.

  The trade-off worth naming: unlike your schemes, this needs an account. A
  collection is hundreds of small decisions, and leaving that in one browser's
  storage is a worse promise than asking you to sign in.
- **Add paints straight from the search box.** The ✓ and ☆ buttons now appear on
  each suggestion as you type, so stocking your collection is one click per
  paint instead of opening each one. These particular buttons are mouse-only —
  the dropdown is a listbox, and putting real controls inside it would break it
  for anyone using a screen reader — so from the keyboard, pick the paint and
  use the buttons on its page as before.
- **The buttons in the visualiser too.** Every layer of a scheme now shows
  whether you own that paint, and lets you add it to your wishlist without
  leaving the designer — which is the moment you actually discover you need it.
  A layer that's a blend gets a button for each paint in it, including the
  medium, since those are separate pots you have to own. Colours you typed in
  by hand show nothing, as there's no catalogue paint behind them.
- **The ✓ and ☆ buttons have tooltips**, so you don't have to guess which is
  which.
- **A panel on the homepage** explaining the whole thing, since none of it is
  discoverable if you don't already know the buttons are there.

### Fixed

- A scheme's **Export** could occasionally produce a truncated or failed
  download in Firefox and Safari, which read the file asynchronously while the
  page had already discarded it. The share-image export already worked around
  this; both now share one implementation.

## [0.13.0] - 2026-08-08

Finishes the two social-sharing items left on the roadmap after the share-image
studio shipped, and gives the visualiser a pass of its own: a layer can now be a
mix of paints with a ratio, and can carry a note about how you applied it.

This release needed database changes, applied before it went live:
`0002-v0.13.0-migration-tracking.sql`, `0003-v0.13.0-scheme-photos.sql` and
`0004-v0.13.0-fix-published-photo-read.sql`, in that order. They add the photo
bucket and change what the share page's lookup returns, and the code has no
fallback for either.

### Added

- **A layer can be a mix of paints.** "1:1 Agrax Earthshade + Lahmian Medium" is
  one wash on the model, and it's now one entry in the scheme rather than two
  stacked layers pretending to be separate coats. Add up to five extra paints to
  a layer with **+ Mix**, set the parts (1:1, 2:1, 2:1:1), and the swatch and the
  bar show the blend.
- **Tick "thins" for a medium or a thinner.** Lahmian Medium is a near-white in
  the paint database, so blending it as if it were a pigment turns a 1:1 Agrax
  wash into pale beige — when the real thing is the same brown, just thinner.
  Ticking **thins** keeps that ingredient in the ratio you read but out of the
  colour, so the mix looks like what's in the pot. It's a manual tick because
  there's no reliable way to spot a medium from the database: the same product
  category holds Crackle Medium and Blood for the Blood God, and "Medium" in a
  paint's name is usually a real colour, as in Medium Sea Grey.
- **Notes on a layer.** A short instruction — "airbrush over the upper 75%",
  "glaze into fleshy areas like lips and palms" — kept with the layer it belongs
  to. Notes travel with a shared scheme and show in the recipe on its page, so
  the part that's actually hard to reproduce is no longer the part that gets lost.
  They're deliberately left off the share image: a note needs its own line, and
  the labels are already packed tightly enough that adding one would push whole
  elements off the picture.
- **Your model photo is saved with the scheme.** Signed in, the photo you add in
  the share-image studio now goes with your account rather than staying in one
  browser: open the same scheme on another device and the photo is already there.
  Signed out, nothing changes — the photo stays on your device and is never
  uploaded. Note the photo is all that travels for now: where you placed the
  labels, and how you framed and cropped the shot, are still stored per browser,
  so you'd re-place those on a second device.
- **A shared scheme's page shows the photo.** If you've added one and published
  the scheme, `/scheme/<slug>` shows your model beside the colours. It's visible
  only while the scheme is published; unpublish and it's private again
  immediately. It's the photo itself, not the labelled share image.
- **Three shapes for the share image.** 4:5 for the feed as before, plus 1:1 for
  a square post and 9:16 for a story. A shorter image has less room for labels,
  and the studio lists anything that no longer fits, as it already did.

### Changed

- **The weight slider is gone from every layer.** It set how much of the bar a
  layer took, which is what choosing base, layer or highlight already says — so
  it cost a line in every row to restate the role. The role now sizes the band on
  its own. One consequence worth knowing: the example schemes were tuned with it,
  so their ramps are slightly different now — a final highlight reads a little
  thicker, a wash band a little thinner.
- **Quieter element cards.** The paint count in each card's header and the
  "▲ base / highlight ▼" hint under it have both gone. The ordering is spelled
  out once above the list, and every bar already carries its own count, so on a
  seven-element scheme those two facts were being restated fourteen times.
- **The note box and the mix picker close when you click away**, instead of
  staying open until you press the button a second time.
- The **Create shareable image** button says **Edit shareable image** once the
  scheme has one. "Create" promised a blank studio and then opened onto your own
  model.
- On a shared scheme's page, the photo and the colour bars now sit **side by side
  on a desktop screen** rather than stacked, which pushed the colours below the
  fold. Still stacked on narrower screens.
- Removing a photo, or deleting a scheme, now removes the stored image too.
- The studio's note about where your photo goes now says which of the two it is,
  rather than always claiming the photo never leaves your device.

### Development

Not user-facing, but the reason the above is safe to ship.

- **A staging database, separate from production.** Development and PR previews
  ran against the same Supabase project as the live site, so testing a schema
  change meant making it to production first. There are now two projects, wired
  to Vercel's Production and Preview scopes respectively.
  [`supabase/README.md`](supabase/README.md) is the runbook for setting the
  second one up and for how a change reaches production.
- **Applied migrations are recorded.** A `schema_migrations` table each migration
  writes its own filename into, so "is production up to date?" is a query rather
  than a memory. That question had no answer at all when v0.12.0's migration
  silently rolled back.
- **Paint editing has tests for the first time.** Mixes, ratios, the medium tick
  and notes, and — the cases that matter most — the deletions: a layer that stops
  being a mix has to end up byte-for-byte identical to a plain paint, or every
  saved scheme looks edited on its next load and re-saves itself.
- A test that waited on the autosave was a coin flip — the save is debounced by
  exactly one second and the test's patience was also exactly one second, so it
  only passed on an idle machine. It now controls the clock directly.
- `nanoid` bumped for a high-severity advisory published while this was in
  review. Build-time only; nothing shipped to the browser changed.

## [0.12.0] - 2026-08-02

A code-review pass over everything added since accounts landed, rather than a
feature release. Most of it is things that were quietly wrong.

### Security

- **Schemes you share by link are no longer readable by anyone who asks.**
  Publishing a scheme is meant to make it reachable *by its link* — the link
  carries a long random token precisely so nobody can guess it. In fact the
  database rule behind it said "readable by anyone", full stop: with the public
  key the site ships, it was possible to ask for every published scheme at once
  and get back each one's title, full contents and the id of the account that
  owned it, without needing any link. A shared scheme is now genuinely unlisted —
  reachable only by its own slug, and the owner's account id is no longer part of
  what a viewer receives. **This needs a database change applied before the
  update goes live** (see `supabase/schema.sql`).

### Added

- **You can place a photo label without a mouse.** The share-image studio let you
  choose an element from the keyboard but not say where on the model it points,
  which made the feature's central step mouse-only. With an element armed, Enter
  now drops its marker in the middle of the photo and the arrow keys move it —
  hold Shift to move further.

### Fixed

- **Importing a scheme file no longer overwrites the scheme you had saved.** When
  signed in, importing a `.json` replaced whatever scheme was open — including in
  your account — with no warning and no way back. Import now saves the file as a
  *new* scheme, leaving the one you were on untouched. **Reset** behaved the same
  way and is fixed the same way.
- **Switching schemes mid-save no longer copies one over another.** If you
  changed to a different scheme in the second or so after an edit, the save
  landing afterwards could attach your new scheme's contents to the old one's
  name — and the next reload would write it over the top.
- **A corrupted browser copy of a scheme can no longer wipe the saved one.** If
  the scheme stored in your browser became unreadable, the editor fell back to a
  blank one and then saved *that* over your account's copy at the next sign-in.
- **Shared links now show a preview on social media.** Facebook and Twitter check
  a site's `robots.txt` before fetching a page, and ours told them not to look at
  shared schemes — so the preview image and description that the share page
  exists to provide were never fetched. Shared links still stay out of search
  results.
- **Sharing a scheme deleted on another device now says so**, instead of
  reporting success and handing you a link that leads nowhere.
- **The paint search box no longer shows one thing while the results show
  another.** Going back to a previous search left the box holding the old text.
- **The search suggestions are readable by a screen reader.** Arrowing down the
  list announced nothing at all, on both the homepage and the paints page.
- **⌘-click on "Back to all paints" opens a new tab again**, rather than
  navigating the current one.
- **The filters drawer on a phone behaves like a proper dialog** — Escape closes
  it, the keyboard stays inside it while it's open, and focus returns to the
  button that opened it.
- **Each scheme keeps its own share photo.** Every scheme shared a single photo
  and set of labels, so opening the studio for one scheme showed another's photo,
  with labels landing wherever an element of the same name — "Armour", "Lenses" —
  had been placed on a different model.
- **A photo too large to store now tells you**, instead of disappearing at the
  next reload. Labels pushed off the edge of the frame can also be dragged back
  in rather than being stranded.
- **The "Download PNG" button reports a failure** rather than silently doing
  nothing.
- **Reaching the saved-scheme limit is explained properly.** The message appeared
  in a spot that the next keystroke overwrote a second later, which was most of
  the time.
- Filters could be lost by ticking a facet at the moment a search was being
  applied, and a very long scheme name could be rejected by the server with no
  explanation. Both fixed.

### Changed

- **The paints list is faster to type in.** Every keystroke re-filtered and
  re-sorted all 5,011 paints twice over; it now does that only when the query
  actually changes. The paint database is also downloaded once per visit rather
  than twice.
- The filter checkboxes now read the same aloud as they look on screen — "Oil",
  not "oil".

## [0.11.0] - 2026-08-01

### Added

- **The filters you have applied are now listed at the top of the filter panel.**
  Now that filters follow you from the paint list into a paint page and back, you
  could arrive somewhere with four of them already applied and no way to see what
  they were — the ticked boxes could be several groups down a scrolling sidebar,
  and on a phone they were behind a closed **Filters** drawer. Each applied filter
  is now a chip at the top of the panel, next to **Clear all**, and clicking one
  removes just that filter. On a phone the same list sits above the results, so
  you can see and undo a filter without opening the drawer at all.

### Changed

- **The alternatives plot's vertical axis is labelled.** It now says "Lightness"
  down the side, with a swatch of the darkest and the lightest match at each end —
  the same treatment the horizontal axis already had. Previously the only mention
  of what "up" meant was tucked into the caption underneath.
- **Alternative paint cards give the name the full width.** The match badge
  ("Very close ΔE 2.7") now sits below the name alongside the brand and range,
  rather than beside it. Sharing a line with the badge left long names — "Xb-518
  Zashchitniy Zeleno (russian Postwar Green)" and the like — wrapping to five or
  six words-per-line, with a squashed badge next to them.

### Fixed

- **Notices about your saved schemes are no longer easy to miss.** "That scheme
  was deleted on another device" appeared inside the **My schemes** panel, which
  is often scrolled off the screen — so the thing that explained why your scheme
  had changed was frequently invisible. Messages like this now appear in a box at
  the bottom of the screen, wherever you happen to be on the page, and can be
  dismissed. The same format is used for failures on **My schemes**.

## [0.10.1] - 2026-08-01

### Fixed

- **Deleting a saved scheme now sticks.** With the same account open on two
  devices, deleting a scheme on one and refreshing the other quietly re-created
  it — and refreshing the first brought it back, so a scheme could only really be
  deleted when nothing else had it open. Each device now knows *which* saved
  scheme it is holding rather than trying to recognise it by its contents, so a
  deletion made elsewhere is reported and the most recent remaining scheme opens
  instead. Nothing is ever re-created.
- **Renaming a scheme no longer duplicates it.** Renaming on one device while
  another had it open produced a second copy, and the other device would then
  write its old name back over yours. The new name now lands everywhere, and
  there is still exactly one scheme.
- **+ New scheme starts a new scheme.** On **My schemes** it opened whichever
  scheme you last had in the designer.
- **Editing a scheme deleted on another device no longer reports "Saved" into
  nothing.** It now tells you what happened and moves you to a scheme that still
  exists — and, importantly, it makes sure the scheme really is gone before
  saying so, rather than mistaking an expired sign-in for a deletion.
- **Your scheme list could include other people's published schemes.** Anything
  shared by link was visible in every signed-in user's **My schemes** and in the
  designer's scheme picker. Only ever schemes their owners had deliberately
  published, and never editable by anyone else — but they were never meant to
  appear there.
- Unsaved edits are no longer at risk when a scheme changes elsewhere: if the
  editor is holding changes that haven't reached the server yet, they're kept and
  saved to the same scheme rather than being replaced by the stored copy.

### Changed

- **Schemes refresh when you come back to the tab.** A rename or delete made on
  your phone shows up on your laptop when you switch back to it, instead of only
  after a manual reload.

## [0.10.0] - 2026-07-28

### Added

- **The alternatives plot.** Every paint page can now show its matches arranged
  in space rather than as a ranked list: the paint you're on sits at the centre,
  and each alternative is placed by how it differs from it — hue shift across,
  lightness up. When you want something *slightly* different to the paint in your
  hand, that answers "which way does this one move?" instead of only "how close
  is it?". Greys and other near-neutrals get a saturation axis instead, because
  below a certain saturation a hue angle is noise rather than information — and
  that covers about a quarter of the catalogue, including paints like Abaddon
  Black and Administratum Grey.

  The marks are keyboard-navigable in the same ΔE order as the list, each
  announcing its position, so the axes aren't a visual-only channel. Where too
  many matches would tile into an unreadable block — on a phone especially, or
  for a paint with hundreds of near matches — the plot drops the furthest and
  says how many it left out, and flags any marks it had to nudge apart to keep
  them clickable. The ranked list is still the default view; the toggle sits
  above the matches and rides along in the URL.

- **Filters that follow you.** Narrow the matches to a brand and the filter stays
  applied as you click through — swatch to swatch to swatch — so you can explore
  one manufacturer's range by walking it. The same filters now carry between the
  full paint list and an individual paint page **in both directions**, losing
  nothing on the round trip: filter on `/paints`, click into a paint, keep
  filtering there, and **Back to all paints** returns you to the list exactly as
  you left it. Everything lives in the URL, so any filtered view is a link you
  can share or bookmark.

- **Include discontinued paints** is now available on paint pages too, not just
  browse — useful when you're matching a paint you already own that is no longer
  made, and it means the box you ticked on browse keeps doing something after you
  click into a colour.

### Changed

- **Alternative paint cards are bigger and no longer truncate.** Names and the
  brand · range line wrap to a second line instead of being cut off, which was
  happening on well over a quarter of the catalogue; the swatches are larger too.
- **One filter sidebar, used by both pages.** Browse and the paint pages had
  drifted apart — different heading, different wording for the metallic option,
  different groups. They now render the same component, so they can't disagree
  again.
- **Browse's filter sidebar appears immediately** instead of waiting for the
  ~1MB catalogue file to download and parse.
- **Clear all clears the filters in front of you** and nothing else: browse no
  longer resets your sort order, and a paint page no longer discards a search or
  colour family you arrived with and have no control to restore.

### Fixed

- On mobile, the filter drawer and the desktop sidebar shared one radio group and
  one form label, so changing the finish in the drawer silently moved the hidden
  desktop control, and the **Minimum match** label pointed at the wrong menu.
- A brand that had been renamed or removed from the catalogue acted as an
  invisible filter if it was still in a URL — an empty grid with no checkbox to
  untick it. Unknown brands, ranges and filter values are now dropped on read and
  cleaned out of the address bar.
- Moving between paint pages re-downloaded and re-processed the whole catalogue
  each time. It's now computed once and reused, taking roughly 20ms of blocking
  work off every hop on a mid-range phone.

## [0.9.0] - 2026-07-26

### Added

- **Example schemes on the homepage.** A carousel of five real, fully worked
  schemes — **Ultramarines**, **Death Guard**, **Blood Angels**, **Necrons** and
  **Death Guard (30K)** — replaces the decorative colour bars that used to sit
  beside the visualiser pitch. Between them they cover 38 elements and 148 paints
  across four manufacturers, most elements running a full base → shade → layer →
  highlight recipe with weathering over the top. They're drawn by the same
  component the visualiser itself uses, so what you see on the homepage is genuine
  output: weighted tonal ramps, translucent wash and weathering bands, and each
  element's bar sized by its order. Hover a band to name the paint, exactly as in
  the app.

  Each example opens straight into the designer via `/visualiser?preset=<slug>`,
  so you can start from a finished scheme instead of a blank canvas. Signed in,
  the example is added as a **new** saved scheme and whatever you were working on
  stays untouched; signed out, you're asked first, because your browser holds the
  only copy.

  Examples store **catalogue paint ids and a role, never hex values**, so
  correcting a colour in `data/paints/` updates the homepage automatically. A test
  fails the build if an example ever references a paint that has been renamed or
  removed.

  The carousel rotates on its own but stays out of your way: it stops for
  `prefers-reduced-motion`, pauses on hover and on keyboard focus, stops
  permanently once you use the arrows or dots, and has an explicit pause button.

- **A share-image section on the homepage**, showing a real export from the studio
  rather than a mock-up, paired with the **Death Guard (30K)** example — the
  scheme that actually painted the model pictured. The feature previously had no
  mention anywhere outside the visualiser, so nobody who hadn't already built a
  scheme knew it existed.

### Changed

- The footer disclaimer now covers **game publishers** as well as paint
  manufacturers, and notes that the example schemes are unofficial fan recipes.

## [0.8.0] - 2026-07-25

### Added

- **Share images.** **Create shareable image** in the visualiser opens a studio
  that turns a scheme plus one photo of your model into a 4:5 PNG
  (2160×2700) for social media. Drop a marker on each part of the model and
  it gets a callout with that element's banded ramp and its paint names, joined
  by a leader line — the labelled-photo format painters post on Instagram,
  generated from the scheme you already built. Pan and zoom to frame the shot,
  add your handle, and optionally show each paint's manufacturer and role. Every
  image carries a quiet "generated with paintdex.app" credit.

  **Your photo never leaves the browser.** It is downscaled onto a canvas and
  rendered client-side — there is no upload and no new server route, so the site
  stays static. The photo and your marker positions are kept in this browser
  only (`localStorage`); syncing them to your account is a later phase.

  Markers are stored against the *photo*, not the poster, so they stay on the
  model when you re-frame it. When callouts can't all fit, the layout degrades
  predictably — tighter spacing, then truncated paint lists with `+N more`, then
  dropping the last elements — and always tells you what it left out.

### Changed

- **The visualiser's share actions are now a pair of buttons in their own box**,
  above the scheme editor: **Create shareable image** and **Create shareable
  link** (previously "Create share link", tucked into the signed-in scheme
  picker). Publish status and the copy-link control sit underneath them. The
  image button works signed out; the link button explains that it needs an
  account and a saved scheme.
- The paint "brand · range" label (and the **Custom colour** fallback for a
  colour you mixed yourself) is now a shared helper rather than being written
  out separately in the visualiser's editor rows and the public scheme viewer.

## [0.7.0] - 2026-07-25

### Added

- **`drybrush` role** in the scheme visualiser. It reads as a highlight pass —
  same ramp behaviour and share of the bar — but is its own role so a recipe can
  say which technique was used.
- First **component tests** (`test/scheme-visualiser.test.tsx`, jsdom +
  `@testing-library/react`), covering the sign-in reconciliation wiring — the one
  path where a bug silently loses a user's work. The suite still runs in node by
  default; component tests opt into jsdom per file.

### Changed

- **The visualiser now defaults to the banded (unblended) view**, which shows
  each paint as a discrete step and reads as a recipe rather than a gradient. The
  toggle still switches to the blended view, and the choice is remembered. The
  public shared-scheme viewer is banded to match.
- **Overlay bands are easier to read.** In the banded view every overlay
  (wash/glaze/weathering) is a 14px band rather than 8px. Weathering also takes
  the same share of the bar as a wash or glaze when blended, instead of being
  narrower than both.
- **Weathering keeps its own colour.** Overlays were all composited with
  `multiply`, which models a translucent ink tinted by the colour beneath. That's
  right for a wash or glaze, but wrong for weathering effects — opaque pigments
  sitting *on* the surface. Multiplying Nihilakh Oxide (`#66B39A`) over brass
  produced `#434530`, a brown-green nothing like the paint. Weathering now
  composites normally at 80% opacity, so it reads as itself while still letting a
  little of the base through; washes and glazes keep multiplying as before.
- `scheme-visualiser.tsx` split up (1,175 → 465 lines): its presentational pieces
  moved to `src/components/scheme/`, and its state layers to hooks in
  `src/hooks/` — `use-local-scheme`, `use-scheme-sync`, `use-scheme-share`. The
  browse-index fetch, previously duplicated across four components, is now the
  shared `useBrowseIndex()` hook, and the role pill is shared with the public
  viewer instead of being duplicated there.

### Fixed

- An overlay band landing at the very top or bottom of a bar is no longer
  half-clipped by the bar's rounded edge.

## [0.6.0] - 2026-07-22

### Added

- **Public, shareable scheme links.** Publish any saved scheme to an unguessable
  `/scheme/<slug>` link that anyone can open — no login — to see the colour-bar
  visualisation and the full paint recipe (each element's paints with name,
  brand · range, hex and role). This is the one deliberately **server-rendered**
  route: it emits per-scheme OpenGraph title/description and a generated
  colour-bar preview image (`opengraph-image.tsx`), so links pasted on
  Reddit/Instagram get a rich preview. It reads the scheme anonymously via Row-
  Level Security (`is_public = true`) with a server anon client
  (`src/lib/supabase/server.ts`); everything else stays static.
- **"Save a copy"** on a shared scheme: signed-in viewers can duplicate someone
  else's shared scheme into their own account and open it in the visualiser.
- **"My schemes" page (`/my-schemes`).** A dedicated home for managing saved
  schemes — rename, duplicate, delete, edit (opens in the visualiser), and share
  (publish / copy link) — reachable from the header. Replaces managing schemes
  through the cramped visualiser dropdown.
- **"My paints" page (`/my-paints`).** A placeholder for the upcoming
  owned-paints feature, so the profile area has an obvious home for it.
- **Profile links in the header**, shown only when signed in and grouped on the
  right beside the account icon (collapsing into the mobile menu), so they read
  as signed-in features.
- Pure share-slug helpers (`src/lib/scheme/share.ts`) with unit tests.

### Changed

- **Visualiser scheme controls consolidated.** The inline picker and the share
  controls are now a single card, and the picker's Delete button is gone —
  deleting a scheme is done from the "My schemes" page. The picker still
  new/selects and autosaves as before.
- The header account menu is now **auth-only** (email + Sign out); scheme
  management moved to the header profile links and the "My schemes" page.
- Extracted the bar visualisation and its hover/tooltip into a shared
  `scheme-bars` component (`Bar` + `useBarHover`), reused by the visualiser
  editor and the new read-only shared-scheme view.

## [0.5.0] - 2026-07-21

### Added

- **Autocomplete suggestions on the paint database search.** Typing in the
  `/paints` search box now shows a dropdown of matching paints (swatch, name,
  brand · range, hex); picking one jumps to that paint's page, with arrow-key
  navigation and combobox accessibility. Pressing Enter with nothing highlighted
  still filters the results grid as before. Reuses the same `filterPaints`
  matcher the scheme visualiser's add-paint search already uses.
- **SEO: JSON-LD structured data.** A `WebSite` + `SearchAction` (enabling a
  sitelinks search box pointing at `/paints`) and `Organization` on the home
  page, and `Product` + `BreadcrumbList` on each paint detail page, via a small
  `JsonLd` helper component.
- **SEO: canonical URLs** on every route. The browse page canonicalises to
  `/paints` so its `?q=`/filter query permutations don't fragment as duplicate
  content. Paint pages also get per-paint OpenGraph title/description.

### Changed

- The home page now sets its own title/description metadata instead of inheriting
  the site default, and sitemap entries carry `changeFrequency` hints.

## [0.4.0] - 2026-07-21

### Added

- Signed-out prompt in the visualiser explaining that signing in saves your
  schemes to your account (shown only when accounts are configured).
- A confirmation before the visualiser's Reset button clears a non-empty scheme.

### Changed

- **Scheme visualiser element sizing is now order-based.** The per-element size
  sliders are gone; each element's bar is sized by its position (largest-area
  element first) and elements can be reordered with ↑↓ buttons. Order elements by
  how much of the model they cover (armour first, lenses last). Exported schemes
  no longer include an element `weight`; older exports still import (the key is
  ignored). The per-paint weight slider is unchanged.
- The blend toggle's **Banded** mode now also flattens wash/glaze/weathering
  overlays to a thin line, matching the ramp's hard steps; **Blended** keeps the
  feathered bands. Weathering overlays are also less transparent.
- Visualiser left column reordered (explanation → "My schemes" → scheme title →
  elements) and the how-to rewritten as short paragraphs.
- **Sign in with Google** button now follows dark mode (re-rendered with a
  matching theme), and uses a shorter "Sign in" label on mobile so it fits the
  phone header.
- On mobile, the header nav collapses into a menu, keeping the header within the
  viewport.
- README setup (Supabase/Vercel/OAuth) reframed from owner voice to generic "run
  your own instance" steps ahead of open-sourcing.

### Removed

- Site-wide "work in progress" banner.
- The manual light/dark toggle — the theme now follows the system setting only.

### Fixed

- The "Sign in with Google" button rendered light/white and illegible in dark
  mode.
- The sign-in button made the header wider than the viewport on mobile.
- Search inputs auto-zoomed on iOS Safari (font-size below 16px); they now use
  16px on mobile.

## [0.3.0] - 2026-07-20

### Added

- **Optional user accounts**, powered by Supabase called **directly from the
  browser** — there are still no Next.js API routes and no server components
  reading request-time data, so the site stays static and free to host. Access
  is enforced by Row-Level Security (`supabase/schema.sql`), so the public
  `NEXT_PUBLIC_*` keys are safe to ship. With the env vars unset, the site
  behaves exactly as before (accounts hide themselves; the visualiser stays
  `localStorage`-only).
- **Sign in with Google** via Google Identity Services (`signInWithIdToken`).
  Because auth runs from our own origin, Google's consent screen is branded to
  `paintdex.app` rather than the Supabase callback domain — no paid Supabase
  custom domain needed.
- **Saved schemes synced to your account**: a "My schemes" picker
  (new / select / delete) in the visualiser, debounced autosave, and first-login
  adoption of the scheme built while signed out. The signed-out path is
  unchanged.
- **Brand logo** (`public/logo.svg`) — a colour-wheel "lens" mark — shown in the
  header, plus a 1200×630 social-share image (`public/og-image.png`) wired into
  OpenGraph/Twitter metadata.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
  `NEXT_PUBLIC_GOOGLE_CLIENT_ID` environment variables (documented in
  `.env.example`).

### Changed

- Extracted `toExportShape()` in `src/lib/scheme/io.ts`, shared by the JSON
  export and the account-sync path (stored as `jsonb`, no stringify round trip).
- The header brand mark is now the SVG logo instead of a CSS conic gradient.

## [0.2.0] - 2026-07-19

First public release — Paintdex is now live at
[paintdex.app](https://paintdex.app).

### Added

- **Paint scheme visualiser** (`/visualiser`): plan a miniature's paint scheme
  by grouping paints into elements (armour, robes, lenses…) and see every
  element's colours as aligned vertical bars, so the whole scheme reads
  together. Each paint carries a role — base/layer/highlight build a weighted
  tonal ramp, while wash/glaze/weathering render as translucent overlay passes —
  plus a weight; each element has a weight that sets its bar width. A blend
  toggle switches the bars between smooth gradients and hard bands. Add paints by
  searching the browse index (reusing `filterPaints`) or enter a custom name +
  hex for anything not in the database. Schemes autosave to `localStorage` and
  can be exported/imported as JSON (no account needed). Pure bar and
  import/export logic lives in `src/lib/scheme/` with unit tests.
- Eight more paint brands imported from the upstream dataset — The Army Painter,
  Duncan Rhodes, Green Stuff World, Liquitex, Mig, P3, Scale 75 and Tamiya —
  taking the catalogue from ~2,700 to 4,940 paints across 11 brands.
- Metallic-finish flag (`metallic`) on paint records, independent of `type`
  since brands classify metallics inconsistently. Seeded from `type: "metallic"`
  plus a vetted set of Citadel metallics, shown as a badge on paint cards and
  detail pages, and community-correctable like hex values.
- Metallic/non-metallic filter on the `/paints` browse page (encoded in the URL).
- Filters on each paint's similar-colour list, reusing the browse page's
  checkbox facets: multi-select Brand, Type and Range, plus a Metallic /
  Non-metallic finish control. Applying a filter re-ranks the whole catalogue
  client-side (reusing the browse index) rather than narrowing the precomputed
  top matches, so e.g. filtering Auric Armour Gold's matches to a single brand
  surfaces real matches from deeper in the catalogue instead of an empty list.
  This replaces the old "other brands only" toggle, whose precomputed cross-brand
  list is no longer built — halving the similar-colour index cache.
- A "Minimum match" control on the similar-colour list that hides looser matches
  by ΔE band (Identical → Show all), defaulting to "Close or better" so the
  least-useful matches are trimmed out of the box.
- Interactive colour-wheel idea added to the roadmap.
- **Public launch on Vercel** at [paintdex.app](https://paintdex.app), with a
  `robots.txt` and a `sitemap.xml` covering every paint page (generated from the
  catalogue). Vercel Analytics and Speed Insights are wired in for traffic and
  real-world performance monitoring.
- Site-wide "work in progress" banner, and a homepage callout giving the paint
  scheme visualiser top billing.

### Changed

- Canonical, social-share and sitemap URLs now point at the production domain
  (`paintdex.app`).
- The visualiser now starts from an empty scheme and Reset clears it, instead of
  seeding a built-in example scheme.
- Homepage copy refreshed for launch (dropped the open-source framing while the
  repository is private).

- The `/paints` browse dataset is now served as a cacheable static asset
  (`public/browse-index.json`, precomputed with lightness + colour family) and
  fetched at runtime instead of being bundled into the client JS, which is
  preloaded to avoid a first-load waterfall. The largest client chunk drops from
  ~852 KB to ~222 KB and the JS no longer grows with the catalogue.
- Similar-colour lists are precomputed once (sharded across CPU cores) into
  `.cache/similar-index.json` and read as an O(1) lookup per paint page; the
  static-generation phase drops from ~32 s to ~17 s and no longer scales
  quadratically with the catalogue.
- The `import:source` script now treats a literal `"null"` code cell as no code.
- Browse-page filters now hide options that would return nothing given the other
  active filters (e.g. selecting Vallejo removes Citadel-only types like
  `contrast` and narrows the Range list). This generalises the previous
  brand-scoped Range list to every facet, and matches the similar-colour list.

### Fixed

- Browse search and filters no longer get stuck when the page is opened directly
  with query params (e.g. following the homepage search to `/paints?q=…`). On a
  statically-generated page `router.replace` was a no-op in that case, so the
  URL — and the results — never updated; URL writes now go through the History
  API, which syncs reliably.
- Search debounce race: a facet toggled mid-debounce is no longer dropped, and
  the timer is cancelled on clear-all and unmount.
- URL filter params (`type`, `sort`) are validated against the known sets
  instead of being cast blindly.
- `PaintWithLab.family` is now typed as `ColourFamily` rather than `string`.
- The precomputed similar-colour lists now match `findSimilar` exactly:
  `getAllPaints()` is ordered name-A–Z-within-brand (the same order the build
  scripts rank in), so paints sharing a hex break equal-distance ties
  identically instead of diverging on which fills the last slot.
- Paint detail pages are pinned to static rendering (`dynamicParams = false`),
  so an unknown id 404s at build instead of trying to read the build-only
  `.cache/similar-index.json` at request time.

### Removed

- Unused `getRanges()` helper from `src/lib/paints/load.ts`.

## [0.1.0] - 2026-07-18

First release: the paint database and colour matching.

### Added

- Searchable, filterable database of 2,600+ paints across Citadel, Vallejo and
  AK Interactive, with every filter encoded in the URL for shareable views.
- Perceptual colour matching on each paint page, ranking the closest colours by
  CIEDE2000 (ΔE) in CIE-Lab space, with an option to see other brands only.
- Filtering and sorting by brand, product range, finish type and colour family.
- Pure, dependency-free colour library (hex parsing, sRGB→XYZ→Lab conversion,
  CIEDE2000, WCAG luminance/contrast, coarse hue-family classification).
- Light and dark mode following the system preference, with a manual toggle.
- Responsive desktop and mobile layouts.
- Open, community-maintained paint data as plain JSON in `data/paints/`, with a
  Zod schema, a `validate:data` script enforcing unique ids and identities, and
  an `import:source` script to (re)import from the upstream dataset.
- Unit tests for the colour maths and filtering logic.
- CI pipeline running lint, data validation, tests and build on every PR.
