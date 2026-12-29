# ArtVu for ViSiON/3

A native VPL gallery for ZIP art packs in ViSiON/3 file areas. Based on
[ArtVu](https://github.com/robbiew/artvu-bbs). Each caller browses a separate
session inside the BBS. The door reads members in memory and can tag whole
packs for the caller's download queue.

**[Install ArtVu](#install)** · [Try your first VPL door](#your-first-vpl-door) · [Follow a ZIP through ArtVu](#how-artvu-works) · [Customize the design](#customize-the-design)

## Screenshots

Press **D** in the gallery to switch between Classic and Midnight. These
80×25 captures use the VPL engine's CP437 output rendered with a VGA font.
Select any image to see it at full size.

| Classic | Midnight |
| --- | --- |
| [![Classic year and pack browser — 2022 linked to the selected Blocktronics on iCE ZIP](docs/screenshots/classic-gallery.png)](docs/screenshots/classic-gallery.png) | [![Midnight year and pack browser — 2022 linked to the selected Blocktronics on iCE ZIP](docs/screenshots/midnight-gallery.png)](docs/screenshots/midnight-gallery.png) |
| [![Classic pack contents — Filename, artist, group and width columns with the filename filter open](docs/screenshots/classic-contents.png)](docs/screenshots/classic-contents.png) | [![Midnight pack contents — Filename, artist, group and width columns with the filename filter open](docs/screenshots/midnight-contents.png)](docs/screenshots/midnight-contents.png) |
| [![Classic ansi viewer — Jadzia with its SAUCE header and horizontal scroll indicator](docs/screenshots/classic-viewer.png)](docs/screenshots/classic-viewer.png) | [![Midnight ansi viewer — Jadzia with its SAUCE header and horizontal scroll indicator](docs/screenshots/midnight-viewer.png)](docs/screenshots/midnight-viewer.png) |
| [![Classic sauce details — ICE metadata showing recorded dimensions, iCE colors and IBM VGA font](docs/screenshots/classic-details.png)](docs/screenshots/classic-details.png) | [![Midnight sauce details — ICE metadata showing recorded dimensions, iCE colors and IBM VGA font](docs/screenshots/midnight-details.png)](docs/screenshots/midnight-details.png) |

The viewer shows *Jadzia* by Kirkman. The SAUCE panel shows *ICE* by
Mr.R0b070. Both are from [Blocktronics on iCE](https://16colo.rs/pack/blocktronicsonice).

## What is VPL?

**VPL (Vision Programming Language)** is ViSiON/3's built-in scripting
system. You write JavaScript in a text file. When a caller picks a menu
command, the BBS runs the script and gives it an object called `v3`.
Through that object, the script can talk to the caller's terminal, look up
file areas, read messages, and use the board's download queue. You can
install a VPL door without compiling anything, running Node.js, or setting
up a dropfile.

Imagine a caller browsing a 1995 art pack. They press Enter to see a piece,
then **T** back at the file list to download the pack later. ArtVu uses
the same file record, access checks, and batch queue as the BBS file menu.
Your regular file import process supplies the gallery. The caller can
leave the door and finish the download through the board.

Each caller gets a separate JavaScript runtime. Two callers can pan the
same piece in different directions or choose different themes. A change
to a BBS record, like tagging a ZIP, can outlast the script. That's also
why you should review scripts before installing them. VPL runs inside
the BBS process and exposes functions that can change board data.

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

Already running the Go door under `ARTVU`? Give this one a unique code
such as `VPLART` and use `DOOR:VPLART` on its menu key.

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

## Your first VPL door

Try a small experiment on a test menu. In a few lines you can show a
caller how many ZIPs they can see in one area. This exercise is optional
and uses its own door code, so you can leave ArtVu running.

### 1. Give the caller a screen

Save this as `scripts/packcount.js` under your BBS directory.

```js
v3.console.clear();
v3.console.println("|11Art packs on this board|07");
v3.console.writeln("Welcome, " + v3.session.user.handle + "!");
v3.console.pause();
```

`println` interprets ViSiON/3 pipe colors. `|11` sets bright cyan and
`|07` returns to light grey. Use `writeln` for literal text such as a
caller's handle or a filename, where a pipe might be part of the name.
The pause keeps the screen up until the caller presses a key.

### 2. Wire the script to a menu

Add this object to the existing array in `configs/doors.json`, or use
**Configuration Editor → Door Programs → Doors → VPL Script**. Replace
`ART` with a file area **tag** from your board.

```json
{
  "code": "PACKCOUNT",
  "name": "Count art packs",
  "type": "v3_script",
  "working_directory": "scripts",
  "script": "packcount.js",
  "args": ["ART"]
}
```

In the menu editor, assign an unused key to `DOOR:PACKCOUNT`. Save the
menu, add the key to your menu art, and try it as a caller. You should see
your handle. The menu knows the door by its **code**. The door record
tells ViSiON/3 which **script** to run and what **arguments** to pass.

### 3. Ask the BBS about its files

Replace the contents of `packcount.js` with this version and enter the
door again. ViSiON/3 reads the script on each launch, so editing the
JavaScript alone doesn't require a restart.

```js
var tag = v3.args[0];
var area = v3.file.area(tag);
v3.console.clear();
if (!area) {
    v3.console.writeln("Area unavailable: " + tag);
} else {
    var packs = v3.file.list(area.id).filter(function (file) {
        return /\.zip$/i.test(file.filename);
    });
    v3.console.writeln(area.name + " has " + packs.length + " ZIP files.");
}
v3.console.pause();
```

`v3.args[0]` is the first argument in the record. The BBS resolves the
tag to an area and supplies its numeric ID. The script requests that
area's file records and keeps names ending in `.zip`, ignoring case.
An unavailable area and a visible area with zero ZIPs give different
results. Try a regular caller account to check your access rules.

**Try one change.** Insert the following line after the count, inside
the `else` block. With at least one ZIP present, the caller will also see
the first filename.

```js
if (packs.length) v3.console.writeln(packs[0].filename);
```

You can reuse the script on another menu with a second door code and a
different area tag. ArtVu takes the same idea further by accepting
multiple tags in one door record.

## How ArtVu works

Open [artvu.js](artvu.js) and search for these function names while you
try the [demo pack](#install).

| What you do | Where to look | What the BBS provides |
| --- | --- | --- |
| Choose an area | `catalog()` | `v3.file.areas()` lists areas visible to the caller. ArtVu applies the configured tags and groups ZIPs by area. |
| Open a ZIP | `members()` | `v3.file.members()` lists entries. ArtVu skips directories, unreadable entries and unsupported extensions. |
| Select a piece | `contents()` and `sauce()` | `v3.file.readMember()` reads one entry in memory. `v3.ansi.sauce()` reads title, artist and group from the artwork's metadata. ArtVu reads extra fields such as width and font. |
| Press **]** on `scroll.ans` | `viewer()` and `windowRow()` | `v3.ansi.render()` turns cursor movements and colors into rows. ArtVu shows the right edge of the 160-column canvas and keeps the color active at the crop boundary. |
| Press **Space** | `key()` and `viewer()` | A timed `v3.console.readkey()` returns an empty string on timeout. ArtVu advances one row and still responds to keys. |
| Back out and press **T** | `tag()` | `v3.file.isMarked()`, `mark()` and `unmark()` operate on the caller's batch queue. The whole ZIP is tagged. |

The same pattern works for a newsletter reader or a gallery of ANSI
bulletins. Start with a list the caller can see, read the selected item,
then let the terminal dimensions and keypresses determine what to show.

### When something looks wrong

| Symptom | First check |
| --- | --- |
| The door opens but no packs appear | Compare `args` with the area tags and check the caller's list access. The ZIPs must appear in the BBS file database. |
| A ZIP appears but won't open | Check download access separately. Listing an area doesn't grant permission to read its ZIPs. Then check whether the archive contains supported files. |
| A wide piece wraps at 80 columns | Press **I** to check the recorded SAUCE width. Try **3** for 132 or **6** for 160 columns. |
| No theme switch on **D** | Check that `scripts/data/artvu-theme.json` is valid UTF-8 JSON and includes at least one alternate. Press **D** on the gallery screen. |
| The script stops after 30 minutes | The default door runtime includes time spent waiting for input. Review `max_run_minutes` and the caller's session limits. |

For more experiments, see ViSiON/3's [VPL programming reference](https://github.com/ViSiON-3/vision-3-bbs/blob/main/docs/sysop/scripting/vpl-scripting.md)
and [example scripts](https://github.com/ViSiON-3/vision-3-bbs/tree/main/scripts/examples).
The shipped [archive viewer](https://github.com/ViSiON-3/vision-3-bbs/blob/main/scripts/examples/artview.js)
shows how a script can open a ZIP selected from the BBS file list.

## Can the event scheduler fetch packs?

Yes. ArtVu reads registered ZIPs, so a scheduled import can update the
gallery even when nobody is in the door. The door itself needs no fetcher.

For automatic updates, install [fetch16c](https://github.com/robbiew/fetch16c)
on the BBS host. Configure a [ViSiON/3 event](https://github.com/ViSiON-3/vision-3-bbs/blob/main/docs/sysop/advanced/event-scheduler.md)
to run your own maintenance script. For example, to populate an existing
`ART2026` area, have the script do the following in order.

1. Run `fetch16c --year 2026 --path /srv/art-cache --keep-archives`.
   Use a dedicated cache from the first run. Completed packs can be
   skipped even if an earlier run discarded the original archives.
2. Stage only approved, successfully downloaded ZIPs from
   `/srv/art-cache/2026/` in a separate import directory. The
   `--art-only` option filters extracted files. Callers can download
   **everything in the original ZIP**.
3. From the BBS root, run
   `./helper files import --area ART2026 --dir /srv/art-inbox/2026 --dry-run`.
   Check the preview before removing `--dry-run`. The helper skips filenames
   already registered in the area, ignoring case. It won't replace a revised
   pack with the same name.

Test the script manually before enabling the event. Stop on fetch errors
and prevent overlapping runs. Press **R** in the gallery to refresh the list.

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
