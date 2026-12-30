"""Package the native Linux build or stage the Windows installer input."""

import argparse
from pathlib import Path
from shutil import copy2, copytree
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def notices(folder, sdk):
    licenses = folder / "licenses"
    copytree(ROOT / "tools/licenses", licenses, dirs_exist_ok=True)
    (licenses / "blood").mkdir(exist_ok=True)
    for name in ("LICENSE", "THIRD-PARTY-NOTICES.md", "UNICODE-LICENSE.txt"):
        copy2(sdk / name, licenses / "blood" / name)


def linux_package(sdk):
    # Fix timestamps and modes so extraction preserves the executable bit.
    archive = DIST / "Courier-linux-x64.zip"
    with TemporaryDirectory() as temp, ZipFile(archive, "w") as out:
        folder = Path(temp)
        notices(folder, sdk)
        copy2(ROOT / "tools/wgpu-native.LICENSE", folder / "licenses")
        copy2(ROOT / "courier", folder)
        copy2(ROOT / "libwgpu_native.so", folder)
        (folder / "README.txt").write_text(
            "Courier for Linux x64\n\n"
            "Extract all files together. Open a terminal in this folder and run ./courier.\n"
            "Keep libwgpu_native.so beside the executable. Courier needs a desktop with "
            "Vulkan support and uses curl for external services.\n\n"
            "https://github.com/Hubert-Rybak/wcf-courier#readme\n",
            encoding="utf-8",
        )
        for path in sorted(folder.rglob("*")):
            if path.is_file():
                info = ZipInfo("Courier/" + path.relative_to(folder).as_posix())
                info.create_system = 3
                info.external_attr = (0o100755 if path.name == "courier" else 0o100644) << 16
                out.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED)
    print(archive)


def windows_stage(sdk):
    # Only the installer is distributed. Inno Setup adds the launcher and icon.
    folder = DIST / "Courier"
    folder.mkdir(exist_ok=True)
    notices(folder, sdk)
    copy2(ROOT / "courier-native.exe", folder)
    print(folder)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("platform", choices=["linux-x64", "windows-x64"])
    parser.add_argument("blood_dir", type=Path, help="directory containing the Blood SDK license files")
    args = parser.parse_args()
    DIST.mkdir(exist_ok=True)
    if args.platform == "linux-x64":
        linux_package(args.blood_dir)
    else:
        windows_stage(args.blood_dir)
