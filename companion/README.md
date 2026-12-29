# ArtVu pack sync

This optional maintenance job uses [fetch16c v2.2.0](https://github.com/robbiew/fetch16c/releases/tag/v2.2.0)
to fetch a year of 16colo.rs packs, then registers new art-only ZIPs through
ViSiON/3's own file importer. The VPL door works independently.

## Install and preview

1. Download the matching companion from [ArtVu releases](https://github.com/ViSiON-3/v3-vpl-artvu/releases).
   Extract the included `artvu-sync` folder under the BBS's `doors/` directory.
   Use `darwin` on macOS, `amd64` on Intel/AMD x64 and `arm64` on Apple Silicon
   or ARM64. On Unix, run `chmod +x doors/artvu-sync/fetch16c` if needed.
2. Install Python 3.9 or newer on the host. No pip packages are required.
   The BBS account needs outbound HTTPS, write access to the companion's
   private cache and target area, and permission to execute the BBS helper.
3. Create a dedicated file area such as `ART2026` with the desired list
   and download access. Restrict uploads to sysops. Include its tag in
   ArtVu's door arguments. Keep the cache outside all downloadable areas.
4. From the BBS root, try one pack first.

```sh
python3 doors/artvu-sync/sync.py --year 2026 --area ART2026 --pack blndr2026
```

The preview downloads files into `doors/artvu-sync/cache/2026/` and runs
the helper in dry-run mode. Check the proposed filenames and cached art.
Add `--apply` to import. Repeat `--pack` for an allowlist of exact names.
Omitting it includes all eligible packs for the year, including future
additions. Only enable that on areas where unattended publishing is appropriate.

## Schedule it

Add the object in [event.json](event.json) to the existing `events` array
in `configs/events.json`, or use **Configuration Editor → Event Scheduler**.
Set the absolute Python executable, year and tag for your board. On Windows,
use the path to python.exe and the installed helper.exe and fetch16c.exe.
Check the command manually first. Enable the event when ready.

The example runs at 03:15 board time with a 30-minute timeout. ViSiON/3
expands `{BBS_ROOT}` and runs the job there. Check the WFC Events tab for
the result, then press **R** in the gallery. For a new year, create an area,
add its tag to ArtVu and update the event's year and area together.
Stagger multiple jobs. Concurrent runs sharing a cache fail immediately.

## Backfill 1990–2025

Treat the historical archive as a one-time import. Keep the recurring event
for the current year. There is no need to schedule 36 nightly downloads.

### Map years to file areas

Back up `configs/file_areas.json` and `configs/doors.json`. In ViSiON/3,
create one area per year with a unique ID, tag and directory. Reuse any
existing year areas. Copy the access rules from a working art area on your
board and restrict uploads to sysops. Here are three sample areas.

| Year | Tag | Display name | Directory under data/files |
| --- | --- | --- | --- |
| 1990 | ART1990 | ANSI Art 1990 | art1990 |
| 1991 | ART1991 | ANSI Art 1991 | art1991 |
| 2025 | ART2025 | ANSI Art 2025 | art2025 |

In the ArtVu door record, include each tag in `args` along with the
current year's tag. The following command prints a JSON array you can
paste as the value of `args`. It doesn't edit your board.

```sh
python3 -c 'import json; print(json.dumps(["ART" + str(y) for y in range(1990, 2027)]))'
```

ViSiON/3 can defer loading new file areas until all callers are offline.
Look for the file-area reload in the BBS log. ArtVu lists only areas
with ZIPs visible to the caller.

### Run a preview, then import

Start in the BBS root. The first command lists source packs without
downloading them. The second downloads one year and previews its import.

```sh
doors/artvu-sync/fetch16c --from-year 1990 --to-year 2025 --dry-run
python3 doors/artvu-sync/sync.py --year 1990 --area ART1990
```

Some early packs use LHA or ARJ. Make a compatible extractor such as
`7zz` available on your PATH before starting. See the
[fetch16c extractor guide](https://github.com/robbiew/fetch16c#optional-extractors).
Allow room for both the extracted cache and the ZIPs. Avoid overlapping
a long import with the scheduled job.

When the preview looks right, run this Bash loop. It processes one year
at a time, saves a log per year, and reports failures for follow-up.

```bash
mkdir -p doors/artvu-sync/history
for year in {1990..2025}; do
  log="doors/artvu-sync/history/$year.log"
  if python3 doors/artvu-sync/sync.py --year "$year" --area "ART$year" --apply >"$log" 2>&1; then
    echo "$year finished"
  else
    echo "$year needs review in $log"
  fi
done
```

Check both the fetch and import summaries. A listing on 16colo.rs can
lack a downloadable archive. A downloaded pack can also have no supported
textmode files. A year with a fetch error stops before import, so retry it
after correcting the error. Completed downloads are cached and existing
ZIPs are skipped. The standard companion imports completed archives only.
It does not reconstruct missing ZIPs from individual gallery files.

Press **R** in the gallery, select a year, open a pack, and compare the
file list with the import log. Try both a regular caller and a sysop to
check list and download access.

## What gets published

The job builds **new ZIPs**, preserving nested paths and original bytes
of supported art and text files up to 4 MiB each. It excludes other files,
including executables, and skips damaged or incomplete packs, packs with
over 4,096 eligible members, and names outside the supported filename
pattern. Extension filtering is not malware scanning or content moderation.
The importer leaves FILE_ID.DIZ inside the ZIP and skips DIZ extraction.

A failed fetch stops the import. Completed manifests make retries faster.
Existing ZIP filenames are skipped, including hand-installed packs. To
replace an existing pack, review it separately using the BBS file tools.
A helper error can leave partial results. Check area metadata and files
before retrying. Disabling the event stops future runs and preserves the
packs and cache.

## Build release packages

From the source checkout with the GitHub CLI and Python installed, run

```sh
gh release download v2.2.0 -R robbiew/fetch16c --dir assets
python3 companion/package.py assets dist
```

The builder checks the pinned SHA-256 digests before including the upstream
binaries and license. Version tags trigger the same build in GitHub Actions.
