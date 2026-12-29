# ArtVu for ViSiON/3

A native VPL gallery for ZIP art packs in ViSiON/3 file areas. Based on
[ArtVu](https://github.com/robbiew/artvu-bbs). Each caller browses a separate
session inside the BBS. The door reads members in memory and can tag whole
packs for the caller's download queue.

## Install

Use a ViSiON/3 build with `v3.file.members`, `readMember`, batch marking,
`v3.console.readkey`, `v3.ansi.render` and `sauce`. Tested against the scripting
engine in ViSiON/3 commit `43d26049`. The door needs an ANSI terminal at
least 20×8. Start with 80×25 for the classic layout.

1. Copy `artvu.js` to the BBS's `scripts/` directory. Optionally copy
   `artvu-theme.json` into `scripts/data/`. Keep the theme in UTF-8.
2. Add the single record in [doors.json.example](doors.json.example) to
   `configs/doors.json` or enter it through the door editor. Replace `ART`
   with your file area tag. Use one argument per area, for example
   `"args": ["ART1994", "ART1995"]`. An empty array scans all areas the
   caller may list, including unrelated ZIPs. Explicit tags work best.
3. Add `DOOR:ARTVU` to a free menu key and update the corresponding menu art.
4. Register ZIPs in those file areas through the BBS. The caller needs list
   access to see the area and download access to browse its archives.
   For a first pack, run the following from this checkout and import the ZIP.

```sh
zip -j artvu-demo.zip demo/FILE_ID.DIZ demo/scroll.ans
```

The left column lists areas. A four-digit year in an area's tag or name
becomes its label. Other areas use their names. Duplicate labels include
the tag. The right column shows ZIP names and counts of supported members.
Nested paths appear as filenames in one list.

## Controls

| Screen | Keys |
| --- | --- |
| Gallery | Left/right switches columns. Enter selects the area, then opens a pack. D cycles installed themes for this visit. |
| Gallery and files | Arrows, Home, End, PgUp and PgDn move. / filters, R reloads, T tags or untags the selected ZIP. |
| Files | Enter opens a piece. Filter by filename, title, artist or group. Enter an empty filter to clear it. |
| Viewer | Arrows pan, PgUp/PgDn scroll, Home returns to the origin, End goes to the bottom, [ and ] jump horizontally. |
| Viewer | I shows SAUCE and comments. H toggles the header. C toggles iCE backgrounds. 8, 3 and 6 render at 80, 132 and 160 columns. |
| Viewer | Space toggles autoscroll. + slows it down and - speeds it up. |
| All | ? opens contextual help. Q or Esc backs out. |

## Customize the design

Edit [artvu-theme.json](artvu-theme.json) on the board. Changes take effect
on the next launch. Classic is the default. Each object in `alternates`
defines another design, with missing values taken from the built-in Classic
defaults. The sample includes Midnight. Remove the alternates to lock in
one design. Callers' choices stay local to their session.

* `name` labels a theme. `title` sets the gallery title.
* `colors` contains ANSI SGR parameters. For example, `"active": "0;1;37;44"`
  draws the active lightbar in bright white on blue. Use `parent` for the
  inactive selection, `connector` for the link, `muted` for unselected
  entries, `text` for headings and body text, `accent` for borders,
  `metadata` and `label` for viewer fields, and `banner` and `footer` for bars.
* `headerArt` and `footerArt` replace one row each. Empty strings use the
  built-in bars. Use single-cell characters, UTF-8 block art and optional
  ANSI SGR colors. Other control sequences are disabled. The header expands
  `{title}` and `{name}` (current filename). Include `{help}` in the footer
  for shortcuts. The viewer reserves space for progress. Prompts and notices
  temporarily take over the bottom row.
* `font` defaults to null. A numeric [CTerm font selector](https://syncterm.bbsdev.net/cterm.html)
  from 0 to 255 requests a terminal-provided font for the UI when the board
  reports TERM_FONT_SELECT=1. This uses alternate slot 4 and SGR 14. The
  primary font stays available for art. On normal exit the door assigns
  selector 0 to slot 4. The client must support that slot and font.

Example custom bars inside a theme object:

```json
{
  "headerArt": "\u001b[1;36;44m ░▒▓█  {title}    {name}",
  "footerArt": "\u001b[0;30;46m ▌ {help}"
}
```

## Limits and development

ViSiON/3 lists up to 4,096 ZIP entries and reads members up to 4 MiB.
ArtVu shows readable ANS, ANSI, ASC, TXT, NFO, DIZ, MEM, LIT and ICE files.
It reads metadata for visible files on demand. Filtering can read every
supported member in a pack. The renderer caps width at 255 columns and
height at 4,000 rows or 320,000 cells, whichever applies first. Art without
a SAUCE width starts at 80 columns.

Run `./tests/run.sh /path/to/vision-3-bbs` with the BBS's Go toolchain.
The default checkout is `~/GitHub/vision-3-bbs`. The runner uses a Go test
overlay and temporary areas, accounts and ZIPs. It leaves the BBS source
and live data untouched. Go is only needed for these tests.
