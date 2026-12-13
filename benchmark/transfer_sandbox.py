"""Offline smoke test on Apple Silicon. Only the built-in synthetic fixture can enter a guest."""

import base64
import gzip
import hashlib
import json
import os
import shutil
import stat
import struct
import subprocess
import tarfile
import tempfile
import zlib
from pathlib import Path

from transfer import ROOT, check

CACHE = ROOT / ".bench-cache/transfer-sandbox-v1"
DIGESTS = {
    "vfkit": "0ed83fc8ca7aa708598835480dba1362406aa7cd1dab3b27464eb76327d9652d",
    "vmlinuz": "4ac63d06e6cf5820905ffa7741292cfbe90fb0cf1edba4c42e871f6daf699437",
    "alpine.tar.gz": "3f1bd6811370264cc363bb991ff15ac67621b239ea6e25ff2eb22af3d0641473",
    "qemu-0.tgz": "3491c3e68b6627d582b29b6d3717b344af3b271eed64c5a784fe3871fbfb9a18",
    "python-0.tgz": "74c614fb2c68574f50c582dcc9c18c46618bd6ff2019768190aacfb861ce51d2",
    "python-2.tgz": "e659d88ced5f128ebe18dd6f345e14b99d1033c55d8ab28343cad8b883811d69",
}
# No block device, filesystem share, network, guest agent, sockets or REST endpoint.
INIT = b"""#!/bin/sh
export PATH=/bin:/sbin:/usr/bin:/usr/sbin
mount -t devtmpfs devtmpfs /dev
exec >/dev/hvc0 2>&1 </dev/null
mount -t proc proc /proc
mount -t sysfs sysfs /sys
mount -t tmpfs -o size=8m,nosuid,nodev tmpfs /tmp
mkdir /tmp/work
chown nobody:nobody /tmp/work
cd /tmp/work
export HOME=/tmp/work
timeout 8 su nobody -s /bin/sh -c 'env -i HOME=/tmp/work PATH=/bin:/usr/bin /bin/sh -eu /probe'
echo "QWT_EXIT=$?"
poweroff -f
"""
PROBE = b"""test "$(id -u)" = 65534
test -d /sys/class/net
test "$(echo /sys/class/net/*)" = /sys/class/net/lo
test ! -e /Users && test ! -e /var/run/docker.sock && test ! -e /root/.docker
test ! -w /etc && test ! -e /dev/vda
test -z "$(grep -E 'virtiofs|9p|nfs' /proc/mounts)"
test -z "$(env | grep -E 'TOKEN|SECRET|KEY|CREDENTIAL' || true)"
echo "QWT_BOOT=$(cat /proc/sys/kernel/random/boot_id)"
python() { /usr/bin/qemu-x86_64 /usr/local/bin/python3.12 -B -I -S "$@"; }
python -c 'import os,sys; assert sys.platform=="linux" and os.uname().machine=="x86_64"; print("QWT_PY="+sys.version.split()[0])'
"""
TOOL = b"""test ! -e /tests && test ! -e /submission.py
printf 'def twice(x):\\n    return x + x\\n' > output.py
python output.py
touch tool-was-here
echo "QWT_FILE=$(base64 output.py)"
"""
GRADE = b"""test ! -e tool-was-here && test ! -e output.py
test ! -w /tests/check.py && test ! -w /submission.py
python /tests/check.py
"""
CHECK = b"""import sys
sys.path.insert(0, '/')
from submission import twice
print('QWT_PASS=' + str(sum(twice(i) == n for i, n in [(0,0), (5,10), (-3,-6)])))
"""


def write_entry(out, name, mode, body=b""):
    """Emit newc directly. Never unpack guest symlinks or executables onto the host."""
    encoded = name.encode() + b"\0"
    fields = (out.tell() + 1, mode, 0, 0, 1, 1, len(body), 0, 0, 0, 0, len(encoded), 0)
    out.write(b"070701" + b"".join(b"%08x" % i for i in fields) + encoded)
    out.write(b"\0" * (-out.tell() % 4) + body + b"\0" * (-len(body) % 4))


def base_image(out):
    for filename in ("alpine.tar.gz", "qemu-0.tgz", "python-0.tgz", "python-2.tgz"):
        with tarfile.open(CACHE / filename) as bank:
            for entry in bank:
                name = entry.name.removeprefix("./")
                if name in ("", "."):
                    continue
                if filename == "qemu-0.tgz" and name != "usr/bin/qemu-x86_64":
                    continue
                if filename == "python-0.tgz" and name not in ("lib/ld-musl-x86_64.so.1", "lib/libc.musl-x86_64.so.1"):
                    continue
                if filename == "python-2.tgz" and not (
                    name in ("usr/local/lib", "usr/local/lib/python3.12", "usr/local/lib/python3.12/lib-dynload", "usr/local/bin/python3.12")
                    or name.startswith(("usr/local/lib/libpython3.12", "usr/local/lib/python3.12/encodings"))
                    or (name.startswith("usr/local/lib/python3.12/") and name.count("/") == 4 and name.endswith(".py"))
                ):
                    continue
                if entry.isdir():
                    write_entry(out, name, stat.S_IFDIR | entry.mode)
                elif entry.issym():
                    write_entry(out, name, stat.S_IFLNK | entry.mode, entry.linkname.encode())
                elif entry.isfile():
                    write_entry(out, name, stat.S_IFREG | entry.mode, bank.extractfile(entry).read())
    write_entry(out, "init", stat.S_IFREG | 0o700, INIT)
    return out.tell()


def boot(folder, offset, submission=None):
    state = json.loads((ROOT / "public/dimension-unified.json").read_bytes())
    check(state.get("resources", {}).get("pressure") != "critical", "Critical memory pressure")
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
    subprocess.run(cmd, cwd=folder, stdin=subprocess.DEVNULL, env={"PATH": "/usr/bin:/bin", "HOME": str(Path.home()), "TMPDIR": tempfile.gettempdir()},
                   check=True, timeout=14, stdout=subprocess.DEVNULL)
    lines = log.read_text(errors="replace").splitlines()
    check(lines.count("QWT_EXIT=0") == 1, "Guest checks failed. " + " ".join(lines[-6:])[:360])
    return dict(line.split("=", 1) for line in lines if line.startswith("QWT_"))


def smoke():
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
        tool = boot(folder, offset)
        data = base64.b64decode(tool["QWT_FILE"], validate=True)
        check(data == b"def twice(x):\n    return x + x\n", "Fixture mismatch")
        good = boot(folder, offset, data)
        bad = boot(folder, offset, data.replace(b"+", b"-"))
        check(len({vm["QWT_BOOT"] for vm in (tool, good, bad)}) == 3, "Guest reused")
        check((good["QWT_PASS"], bad["QWT_PASS"]) == ("3", "1"), "Wrong grading")
        return {"fixture": "synthetic-only", "guests": 3, "pythonAmd64": tool["QWT_PY"],
                "validTests": "3/3", "mutatedTests": "1/3", "network": "loopback-only", "uid": 65534}


if __name__ == "__main__":
    os.umask(0o077)
    print(json.dumps(smoke()))
