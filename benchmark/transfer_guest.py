"""Private offline Docker guests. Never mount the checkout or extract a submission on the host."""

import io
import json
import re
import subprocess
import tarfile
import tomllib
from contextlib import contextmanager
from pathlib import PurePosixPath

from transfer import ROOT, check
from transfer_pilot import PILOT

ENV = json.loads(PILOT.with_name("transfer-environment-v1.json").read_bytes())["preflight"]
MATERIALS = ROOT / ".bench-cache/transfer-sandbox-v1" / ("materials-" + ENV["plan"][:16])
BASE = "python@sha256:168d3a5d10f2152f8e8d77b6843ac82c22a846cfefeef7afdf9aa630404e82a7"
MAX = 16 * 1024 * 1024


def docker(*args, data=None, seconds=60, require=True):
    result = subprocess.run(
        ["docker", "--context", "desktop-linux", *args],
        input=data,
        timeout=seconds,
        capture_output=True,
        check=False,
    )
    if require and result.returncode:
        raise RuntimeError(f"Docker {args[0]} failed ({result.returncode}): {result.stderr[:200]!r}")
    return result.stdout


def image_id(ref, arch):
    meta = json.loads(docker("image", "inspect", ref))[0]
    check(meta["Os"] == "linux" and meta["Architecture"] == arch, "Platform mismatch")
    check(not meta["Config"].get("Volumes"), "Unexpected volume")
    return meta["Id"]


def resolve(suite, name):
    task = MATERIALS / "private" / suite / name
    if suite == "terminal":
        check(name == "coq-block-bound", "Lean capacity not approved")
        return tuple(
            image_id("qwentum-transfer:coq-" + phase + "-v1", "arm64") for phase in ("work", "grade")
        )
    if suite == "deepswe":
        ref = tomllib.loads((task / "task.toml").read_text())["environment"]["docker_image"]
    else:
        check(suite == "nl2repo", "Unknown suite")
        ref = "ghcr.io/multimodal-art-projection/nl2repobench/" + name.lower() + ":1.0"
    locked = ref.split(":")[0] + "@sha256:" + ENV["images"][ref]
    grader = image_id(locked, "amd64")
    return (grader if suite == "deepswe" else image_id(BASE, "amd64")), grader


def cleanup(tag):
    check(re.fullmatch("qw-pilot-[0-9a-f]{16}", tag), "Unknown guest")
    for cid in docker("ps", "-aq", "--filter", "label=org.qwentum.owner=" + tag).decode().splitlines():
        docker("rm", "-fv", cid)


@contextmanager
def guest(tag, suite, image):
    arch = "arm64" if suite == "terminal" else "amd64"
    ram = "4g" if suite == "terminal" else "8g"
    cid = (
        docker(
            "run",
            "-d",
            "--pull",
            "never",
            "--platform",
            "linux/" + arch,
            "--label",
            "org.qwentum.owner=" + tag,
            "--network",
            "none",
            "--cap-drop",
            "ALL",
            "--security-opt",
            "no-new-privileges",
            "--pids-limit",
            "256",
            "--cpus",
            "2",
            "--memory",
            ram,
            "--memory-swap",
            ram,
            "--no-healthcheck",
            "--log-driver",
            "none",
            "--entrypoint",
            "/bin/sh",
            image,
            "-c",
            "exec sleep 36000",
        )
        .decode()
        .strip()
    )
    try:
        state = json.loads(docker("inspect", cid))[0]
        check(
            not state["Mounts"]
            and state["HostConfig"]["NetworkMode"] == "none"
            and state["Image"] == image
            and not state["HostConfig"]["Privileged"],
            "Unsafe guest",
        )

        def run(script, data=None, seconds=60):
            return docker(
                "exec", "-i", "-u", "0", cid, "/bin/bash", "-ec", script, data=data, seconds=seconds
            )

        yield run
    finally:
        docker("rm", "-fv", cid, require=False)


def shell(run, cwd, command):
    # The untrusted command travels on stdin. The host never parses or runs it.
    result = run(
        f"cd {cwd}; set +e; timeout -k 3 90 bash -s 2>&1 | head -c 8193; "
        'printf "\\n[exit %s]" "${PIPESTATUS[0]}"',
        command.encode(),
        110,
    )
    return (
        result[:8192].decode(errors="replace") + "\n[truncated]" + result[-12:].decode(errors="replace")
        if len(result) > 8205
        else result.decode(errors="replace")
    )


def files_only(blob, exclude=()):
    """Repack plain relative files only, stripping links, owners, modes and special entries."""
    check(0 < len(blob) <= MAX, "Invalid workspace size")
    result = io.BytesIO()
    seen = set()
    with (
        tarfile.open(fileobj=io.BytesIO(blob), mode="r:") as src,
        tarfile.open(fileobj=result, mode="w") as dst,
    ):
        for entry in src:
            path = PurePosixPath(entry.name)
            check(not path.is_absolute() and ".." not in path.parts, "Unsafe artifact path")
            if entry.isdir() or any(path == p or p in path.parents for p in exclude):
                continue
            check(
                entry.isfile() and not entry.sparse and path.parts and path not in seen and len(seen) < 4000,
                "Unsupported artifact entry",
            )
            seen.add(path)
            clean = tarfile.TarInfo(str(path))
            clean.size = entry.size
            clean.mode = 0o755 if entry.mode & 0o111 else 0o644
            dst.addfile(clean, src.extractfile(entry))
    return result.getvalue()


def setup(run, suite, name):
    if suite == "nl2repo":
        text = (MATERIALS / "input" / suite / name / "start.md").read_bytes()
        run("mkdir /work; cat > /tmp/specification.md", text)
        return "/work", (
            "Build the Python project from the full specification in /tmp/specification.md. "
            "Read it in sections with sed. Create the implementation in /work. "
            "Submit the whole project.\n\nSpecification opening:\n" + text.decode()[:1800]
        )
    src = (MATERIALS / "input" / suite / name / "instruction.md").read_text()
    run("cd /app; test ! -e /tests; command -v timeout >/dev/null")
    if suite == "deepswe":
        run("cd /app; git rev-parse HEAD; git status --porcelain >/dev/null")
        src += "\nThe evaluator collects all edits automatically. Do not commit or change branches."
    return "/app", src


def collect(run, suite, name):
    task = MATERIALS / "private" / suite / name
    if suite == "deepswe":
        command = tomllib.loads((task / "task.toml").read_text())["verifier"]["collect"][0]["command"]
        base = re.search("git diff --binary ([0-9a-f]{40}) HEAD", command)[1]
        # Disposable guest index, equivalent to collecting the submitted tree without a commit.
        data = run(
            f"cd /app; git add -A; git diff --binary --cached {base} > /tmp/model.patch; "
            f"test $(wc -c </tmp/model.patch) -le {MAX}; cat /tmp/model.patch",
            seconds=300,
        )
        check(len(data) <= MAX, "Patch too large")
        return data
    directory = "/work" if suite == "nl2repo" else "/app"
    exclude = ()
    if suite == "nl2repo":
        exclude = tuple(map(PurePosixPath, json.loads((task / "test_files.json").read_bytes())))
    data = run(
        f"cd {directory}; tar --exclude=.git --exclude=__pycache__ --exclude=.pytest_cache "
        f"-cf /tmp/submission.tar .; test $(wc -c </tmp/submission.tar) -le {MAX}; cat /tmp/submission.tar"
    )
    return files_only(data, exclude)


def assess(run, suite, name, data):
    task = MATERIALS / "private" / suite / name
    if suite == "nl2repo":
        paths = json.loads((task / "test_files.json").read_bytes())
        commands = json.loads((task / "test_commands.json").read_bytes())
        expected = int((task / "test_case_count.txt").read_text())
        check(
            all(
                re.fullmatch(r"[a-zA-Z0-9_./-]+", path) and not path.startswith(("/", "..")) for path in paths
            ),
            "Unexpected test file",
        )
        run(
            "cd /workspace; " + "".join(f"test -e {p}; " for p in paths) + "command -v pytest; tar -xf -",
            files_only(data, tuple(map(PurePosixPath, paths))),
        )
        # The release images already contain dependencies. Keep pip entirely offline.
        check(
            all(cmd.strip().startswith("pip install") for cmd in commands[:-1])
            and commands[-1].startswith("pytest "),
            "Unexpected project commands",
        )
        script = "\n".join(cmd.replace("pip install", "pip install --no-build-isolation") for cmd in commands)
        result = run(
            "cd /workspace; export PIP_NO_INDEX=1 PYTHONPATH=/workspace:$PYTHONPATH; set +e; "
            + "(\n"
            + script
            + "\n) >/tmp/result 2>&1; rc=$?; "
            + 'tail -c 4096 /tmp/result; printf "\\nexit=%s" "$rc"',
            seconds=1800,
        ).decode(errors="replace")
        check(result.endswith(("exit=0", "exit=1", "exit=2", "exit=5")), "Project verifier error")
        check(
            "passed" in result or "failed" in result or "error" in result.lower() or "no tests ran" in result,
            "Missing pytest outcome",
        )
        counts = re.findall(r"\b(\d+) passed\b", result)
        passed = int(counts[-1]) if counts else 0
        check(expected > 0 and passed <= expected, "Unexpected test count")
        return {"reward": passed / expected, "passed": passed, "expected": expected}
    if suite == "deepswe":
        run("mkdir -p /logs/artifacts /tests; cat > /logs/artifacts/model.patch", data)
        for file in ("test.sh", "test.patch", "grader.py", "config.json"):
            run(f"cat > /tests/{file}", (task / "tests" / file).read_bytes())
        run("chmod +x /tests/test.sh")
    else:
        run("mkdir -p /app; cd /app; tar -xf -", files_only(data))
    seconds = tomllib.loads((task / "task.toml").read_text())["verifier"]["timeout_sec"]
    result = run(
        "cd /app; bash /tests/test.sh >/tmp/output 2>&1 || { tail -c 800 /tmp/output >&2; exit 1; }; "
        "head -c 8192 /logs/verifier/reward.json",
        seconds=seconds,
    )
    verdict = json.loads(result)
    check(verdict["reward"] in (0, 1), "Verifier rejected trial")
    return {"reward": verdict["reward"], "verdict": verdict}
