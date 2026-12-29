"""Fetch one year into a private cache and import ArtVu-readable ZIPs."""
import argparse
import contextlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
EXTENSIONS = {".ans", ".ansi", ".asc", ".txt", ".nfo", ".diz", ".mem", ".lit", ".ice"}
EXE = ".exe" if os.name == "nt" else ""


@contextlib.contextmanager
def exclusive(path):
    # OS locks are released even when the scheduler terminates a run.
    with path.open("a+b") as handle:
        if os.name == "nt":
            import msvcrt
            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def stage(year_dir, inbox, existing, selected):
    for folder in sorted(year_dir.iterdir()):
        if folder.is_symlink() or not folder.is_dir():
            continue
        name = folder.name
        if selected and name.lower() not in selected:
            continue
        manifest = folder / ".fetch16c.json"
        if not manifest.is_file() or manifest.is_symlink():
            continue
        record = json.loads(manifest.read_text(encoding="utf-8"))
        if (record.get("version") != 2 or record.get("complete") is not True
                or record.get("year") != int(year_dir.name) or record.get("name") != name
                or record.get("damaged_files")):
            print("Skipping incomplete or damaged pack", name)
            continue
        if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,190}", name):
            print("Skipping unsupported pack name", name)
            continue
        filename = name + ".zip"
        if filename.lower() in existing:
            continue
        entries = []
        for path in sorted(folder.rglob("*")):
            if (path.suffix.lower() in EXTENSIONS and not path.is_symlink()
                    and path.is_file() and folder.resolve() in path.resolve().parents
                    and path.stat().st_size <= 4194304):
                entries.append(path)
        if not entries or len(entries) > 4096:
            print("Skipping pack with", len(entries), "eligible files:", name)
            continue
        with zipfile.ZipFile(inbox / filename, "x", zipfile.ZIP_DEFLATED,
                             strict_timestamps=False) as archive:
            for path in entries:
                archive.write(path, path.relative_to(folder))
        existing.add(filename.lower())
        print("Staged", filename, len(entries), "files")


def run(args):
    root = args.root.resolve()
    areas = json.loads((root / "configs/file_areas.json").read_text(encoding="utf-8"))
    area = next((a for a in areas if a["tag"].upper() == args.area.upper()), None)
    if not area:
        raise ValueError("Create the file area first: " + args.area)
    dest = root / "data/files" / area["path"]
    helper = root / ("helper" + EXE)
    if not helper.is_file():
        raise ValueError("Missing BBS helper: " + str(helper))
    cache = HERE / "cache"
    cache.mkdir(exist_ok=True)
    with exclusive(cache / "sync.lock"):
        cmd = [str(HERE / ("fetch16c" + EXE)), "--year", args.year, "--art-only",
               "--path", str(cache), "--concurrency", "2"]
        for name in args.pack:
            if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,190}", name):
                raise ValueError("Use an exact pack name: " + name)
            cmd.extend(["--pack", name])
        subprocess.run(cmd, check=True, cwd=root)
        year_dir = cache / args.year
        if not year_dir.is_dir():
            raise ValueError("No pack cache for " + args.year)
        existing = {p.name.lower() for p in dest.iterdir()} if dest.exists() else set()
        with tempfile.TemporaryDirectory(dir=cache) as tmp:
            inbox = Path(tmp)
            stage(year_dir, inbox, existing, {p.lower() for p in args.pack})
            if not any(inbox.iterdir()):
                print("No new ZIPs for", area["tag"])
                return
            cmd = [str(helper), "files", "import", "--area", area["tag"], "--dir", tmp, "--no-diz"]
            if not args.apply:
                cmd.append("--dry-run")
            result = subprocess.run(cmd, cwd=root, stdout=subprocess.PIPE, text=True,
                                    errors="replace")
            print(result.stdout, end="")
            result.check_returncode()
            # Some helper builds exit zero even on individual copy errors.
            if not re.search(r"^Summary: .*?, 0 errors$", result.stdout, re.M):
                raise ValueError("Check the helper import summary")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path.cwd(), help="BBS root")
    parser.add_argument("--year", required=True)
    parser.add_argument("--area", required=True)
    parser.add_argument("--pack", action="append", default=[], help="Exact name, repeatable")
    parser.add_argument("--apply", action="store_true", help="Write to the BBS file area")
    options = parser.parse_args()
    if not re.fullmatch(r"(19|20)[0-9]{2}", options.year):
        parser.error("Use a four-digit year")
    try:
        run(options)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit("ArtVu sync failed: " + str(error))
