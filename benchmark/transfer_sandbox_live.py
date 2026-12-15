"""UD task preflight v2. The original smoke module is frozen into GPQA receipts.

Use the same VM images, fixture, isolated guest settings, and grading assertions.
The caller supplies the campaign's live host guard before each guest, including
the negative control. Never consult an archived dashboard for machine health.
"""

import base64
import gzip
import hashlib
import shutil
import stat
import struct
import subprocess
import tempfile
import zlib
from pathlib import Path

from transfer import check
from transfer_sandbox import CACHE, CHECK, DIGESTS, GRADE, PROBE, TOOL, base_image, write_entry


def boot(folder, offset, heartbeat, submission=None):
    heartbeat()
    with (folder / "guest").open("r+b") as out:
        out.seek(offset)
        out.truncate()
        write_entry(out, "probe", stat.S_IFREG | 0o444, PROBE + (TOOL if submission is None else GRADE))
        if submission is not None:
            write_entry(out, "tests", stat.S_IFDIR | 0o755)
            write_entry(out, "tests/check.py", stat.S_IFREG | 0o444, CHECK)
            write_entry(out, "submission.py", stat.S_IFREG | 0o444, submission)
        write_entry(out, "TRAILER!!!", 0)
    with (folder / "guest").open("rb") as src, gzip.open(folder / "initrd.gz", "wb", compresslevel=1) as dest:
        shutil.copyfileobj(src, dest, length=262144)
    log = folder / "serial"
    log.write_bytes(b"")
    cmd = [
        "/usr/bin/arch", "-arm64", str(CACHE / "vfkit"), "--log-level", "error", "--cpus", "1", "--memory", "512", "--kernel", str(folder / "Image"),
        "--kernel-cmdline", "console=hvc0 quiet panic=0 rdinit=/init", "--initrd", str(folder / "initrd.gz"),
        "--device", f"virtio-serial,logFilePath={log}",
    ]
    heartbeat()
    subprocess.run(cmd, cwd=folder, stdin=subprocess.DEVNULL, env={"PATH": "/usr/bin:/bin", "HOME": str(Path.home()), "TMPDIR": tempfile.gettempdir()},
                   check=True, timeout=14, stdout=subprocess.DEVNULL)
    lines = log.read_text(errors="replace").splitlines()
    check(lines.count("QWT_EXIT=0") == 1, "Guest checks failed. " + " ".join(lines[-6:])[:360])
    return dict(line.split("=", 1) for line in lines if line.startswith("QWT_"))


def smoke(heartbeat):
    heartbeat()
    for name, digest in DIGESTS.items():
        with (CACHE / name).open("rb") as src:
            check(hashlib.file_digest(src, "sha256").hexdigest() == digest, "Image mismatch " + name)
    subprocess.run(["/usr/bin/codesign", "--verify", str(CACHE / "vfkit")], check=True)
    with tempfile.TemporaryDirectory() as private:
        folder = Path(private)
        image = (CACHE / "vmlinuz").read_bytes()
        offset = struct.unpack_from("<I", image, 8)[0]
        (folder / "Image").write_bytes(zlib.decompress(image[offset:], 31))
        with (folder / "guest").open("wb") as stream:
            offset = base_image(stream)
        tool = boot(folder, offset, heartbeat)
        data = base64.b64decode(tool["QWT_FILE"], validate=True)
        check(data == b"def twice(x):\n    return x + x\n", "Fixture mismatch")
        good = boot(folder, offset, heartbeat, data)
        bad = boot(folder, offset, heartbeat, data.replace(b"+", b"-"))
        check(len({vm["QWT_BOOT"] for vm in (tool, good, bad)}) == 3, "Guest reused")
        check((good["QWT_PASS"], bad["QWT_PASS"]) == ("3", "1"), "Wrong grading")
        return {"fixture": "synthetic-only", "guests": 3, "pythonAmd64": tool["QWT_PY"],
                "validTests": "3/3", "mutatedTests": "1/3", "network": "loopback-only", "uid": 65534}
