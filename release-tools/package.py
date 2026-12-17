"""Assemble and verify only the supported application files."""
from pathlib import Path
import hashlib, io, re, subprocess, sys, urllib.request, zipfile

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
TOOLS = ROOT / "release-tools"
FILES = (
    "Build Assist.html", "ui.html", "engine.js", "legacy.js", "test.js",
    "Launch.cmd", "Repair.cmd", "Start-BuildAssist.ps1", "README.md",
    "PATCH-REVIEW.md", "VALIDATION.txt", "APP-VERSION.txt",
    "Check-AppUpdate.ps1", "Check-AppUpdate.cmd", "Update.cmd",
    "Update-BuildAssist.ps1", "Rollback.cmd", "Check-GameData.cmd", "Check-GameData.ps1",
)
BOOTSTRAP = "https://github.com/tperr2/PoE2-Build-Assist/releases/download/v1.2.1/PoE2-Build-Assist-v1.2.1.zip"
BOOTSTRAP_SHA = "4c930aeb53a45d24b76c2dee40a19ecd79ba89583c1a55c12c0d014c88963e39"
INITIAL_HASHES = {
    "Build Assist.html": "c123a91f36dd3593328286788b1fbf6a7f828b1c4476b161257d589d1e35b34f",
    "ui.html": "4f6f5b794cb11cd2b6cefd1ce224fa1cdf996a0c6014d4e47493e7e39ef01f18",
    "engine.js": "e024093a5a4adeb78f4737e0fcfe21bd2028b48408925a6114c3997f20200325",
    "legacy.js": "88d140f793dc8464135fcb274a6ec82de5bd709cc9407f42527607c627197844",
    "test.js": "d75d8c24573644fc9ad81c1112f3daabb83e17a785b51547c91a8a251bef7d97",
    "VALIDATION.txt": "06c790b70e09a151ad7fae2047dc527633a6b0c8f9ab140fb159996fc805f48b",
    "Launch.cmd": "b794c64cabf8f16a64105ec933f947026015abea58efd94d63a6178c45af7b1d",
    "Repair.cmd": "1f23c269d64168c5960e31f719b188094e82ee1c78106b1d95432b795c4a394d",
    "Start-BuildAssist.ps1": "c5fd0b2e191de0eadbb7590f6df00c6173bb9db962686bb00e17e7448ec73049",
    "README.md": "c39e1aa49f2008986a4a64376120abd9abe6fb3198edb2fb872d44c28beec994",
    "PATCH-REVIEW.md": "995f4e0deb31b4d5714fe1ccb00fcc1cb553f8282a00b860eb0415ff2cbca6cd",
    "APP-VERSION.txt": "78b591400c56b7b67b8cb3b2b8a8e65e9093897f02ce0878e6b5405c68620fa7",
    "Check-AppUpdate.ps1": "77cc82a4756974547add7ee213ac6860f016137759e6172cbf357b91c62ec3b3",
    "Check-AppUpdate.cmd": "bd7acee5687e35e48f95c84ef09d0181c119f00ad794b4a6f9cd502000763041",
    "Update.cmd": "91a4391976c0b549e1bdda1bbd4b2cea8d659b2f110c69bacb2420c6c5aed585",
    "Update-BuildAssist.ps1": "aca18697767b35e1d0c6f439fa92213b58f2b410873ad358b8b38394b66aee4d",
    "Rollback.cmd": "1d3541a97bede5375f25170005bcda63993f4f04445ea74b1309505e743d1c56",
    "Check-GameData.cmd": "5789861411528f3201f8ec9dfaf693615532472dc3ef64fb384017aea1104a22",
    "Check-GameData.ps1": "1659615200cb0487da7be054d452fcd88a9419506c16743ac961752670f67b55",
}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def bootstrap(version):
    missing = [name for name in FILES if not (APP / name).is_file()]
    if not missing:
        return False
    if version != "1.4.0":
        raise RuntimeError("Only the initial 1.4.0 import may bootstrap missing files")
    request = urllib.request.Request(BOOTSTRAP, headers={"User-Agent": "Build-Assist-CI"})
    with urllib.request.urlopen(request, timeout=60) as response:
        data = response.read(2_000_000)
    if sha(data) != BOOTSTRAP_SHA:
        raise RuntimeError("Pinned v1.2.1 archive hash mismatch")
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for name in missing:
            if archive.namelist().count(name) != 1:
                raise RuntimeError("Missing or duplicate bootstrap member: " + name)
            blob = archive.read(name)
            if name == "test.js":
                blob += (TOOLS / "test-v13.js.append").read_bytes()
            if name == "VALIDATION.txt":
                continue
            if sha(blob) != INITIAL_HASHES[name]:
                raise RuntimeError("Initial source hash mismatch: " + name)
            (APP / name).write_bytes(blob)
        if "VALIDATION.txt" in missing:
            output = subprocess.check_output(["node", "test.js"], cwd=APP)
            blob = archive.read("VALIDATION.txt") + b"\nv1.3.0 regression run\n" + output + (TOOLS / "validation-v14.txt.append").read_bytes()
            if sha(blob) != INITIAL_HASHES["VALIDATION.txt"]:
                raise RuntimeError("Validation report reconstruction mismatch")
            (APP / "VALIDATION.txt").write_bytes(blob)
    return True

def main():
    version = (APP / "APP-VERSION.txt").read_text().strip()
    if not re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", version):
        raise RuntimeError("Invalid application version")
    if version != (TOOLS / "RELEASE-VERSION.txt").read_text().strip():
        raise RuntimeError("Application version differs from approved release marker")
    seeded = bootstrap(version)
    ui = (APP / "ui.html").read_bytes()
    for marker, name in [(b"/*ENGINE*/", "engine.js"), (b"/*LEGACY*/", "legacy.js")]:
        if ui.count(marker) != 1:
            raise RuntimeError("Missing or duplicate template marker: " + name)
        ui = ui.replace(marker, (APP / name).read_bytes(), 1)
    if b'id="bundledTree">null</script>' not in ui:
        raise RuntimeError("Refusing to package embedded game data")
    (APP / "Build Assist.html").write_bytes(ui)
    if version == "1.4.0":
        for name, expected in INITIAL_HASHES.items():
            if sha((APP / name).read_bytes()) != expected:
                raise RuntimeError("v1.4.0 source differs from validated package: " + name)
    for name in ("engine.js", "legacy.js", "test.js"):
        subprocess.run(["node", "--check", name], cwd=APP, check=True)
    with __import__("tempfile").TemporaryDirectory() as temp:
        scripts = re.findall(rb"<script(?:\s[^>]*)?>(.*?)</script>", ui, re.S)
        for i, script in enumerate(scripts):
            if script.strip() == b"null":
                continue
            js = Path(temp) / f"script-{i}.js"
            js.write_bytes(script)
            subprocess.run(["node", "--check", str(js)], check=True)
    output = subprocess.check_output(["node", "test.js"], cwd=APP)
    sys.stdout.buffer.write(output)
    if b"71 total tests passed" not in output and version == "1.4.0":
        raise RuntimeError("Expected 71 regression tests")
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    package = dist / f"PoE2-Build-Assist-v{version}.zip"
    with zipfile.ZipFile(package, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name in FILES:
            content = (APP / name).read_bytes()
            if not content or len(content) > 20 * 1024 * 1024:
                raise RuntimeError("Invalid application file: " + name)
            info = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            archive.writestr(info, content)
    with zipfile.ZipFile(package) as archive:
        if tuple(archive.namelist()) != FILES or archive.testzip():
            raise RuntimeError("Package verification failed")
    (dist / (package.name + ".sha256")).write_text(sha(package.read_bytes()) + "\n", encoding="ascii")
    print("Package and checksum ready:", package.name)

if __name__ == "__main__":
    main()
