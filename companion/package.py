"""Build release ZIPs from the verified upstream fetch16c release assets."""
import hashlib
from pathlib import Path
import sys
import tarfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def build(assets, out):
    out.mkdir(parents=True, exist_ok=True)
    files = ["artvu.js", "artvu-theme.json", "doors.json.example", "LICENSE", "README.md"]
    files += ["login-door.example.json", "login-step.example.json", "artvu-credits.example.json"]
    files += [p.relative_to(ROOT) for d in ["demo", "docs"] for p in (ROOT / d).rglob("*") if p.is_file()]
    with zipfile.ZipFile(out / "artvu-vpl.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            z.write(ROOT / f, f)
    pins = ROOT / "companion/fetch16c-2.2.0.sha256"
    for line in pins.read_text().splitlines():
        digest, name = line.split()
        source = assets / name
        if hashlib.sha256(source.read_bytes()).hexdigest() != digest:
            raise ValueError("Checksum mismatch for " + name)
        windows = name.endswith(".zip")
        platform = name.split("2.2.0_")[1].split(".")[0]
        binary = "fetch16c.exe" if windows else "fetch16c"
        with zipfile.ZipFile(out / ("artvu-sync-" + platform + ".zip"), "w",
                             zipfile.ZIP_DEFLATED) as z:
            for f in ("sync.py", "event.json", "README.md"):
                z.write(ROOT / "companion" / f, "artvu-sync/" + f)
            z.write(ROOT / "LICENSE", "artvu-sync/LICENSE")
            with (zipfile.ZipFile(source) if windows else tarfile.open(source)) as upstream:
                for f in (binary, "LICENSE", "README.md"):
                    data = upstream.read(f) if windows else upstream.extractfile(f).read()
                    target = f if f == binary else f + ".fetch16c"
                    info = zipfile.ZipInfo("artvu-sync/" + target)
                    info.create_system = 3
                    info.external_attr = (0o100755 if f == binary else 0o100644) << 16
                    z.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)
    with (out / "SHA256SUMS").open("w") as checks:
        for f in sorted(out.glob("*.zip")):
            print(hashlib.sha256(f.read_bytes()).hexdigest(), f.name, sep="  ", file=checks)


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]))
