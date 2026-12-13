"""Inspect a frozen run or explicitly replay it in a separate Python process."""
import argparse
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PATTERN = re.compile(
    r"^## Run (\d+)\n\nSHA256 `([a-f0-9]{64})`\n\n"
    r"```python\n(.*?)^```\n\n```text\n(.*?)^```$", re.M | re.S
)


def read_runs(path):
    text = path.read_text(encoding="utf-8")
    runs = PATTERN.findall(text)
    if not runs or len(runs) != text.count("## Run "):
        raise ValueError(f"{path.name} has an incomplete record")
    for number, (idx, digest, source, output) in enumerate(runs, 1):
        if int(idx) != number or hashlib.sha256(source.encode()).hexdigest() != digest:
            raise ValueError(f"{path.name} run {idx} changed")
        compile(source, f"{path.name} run {idx}", "exec")
    return runs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("id", nargs="?", help="e.g. R72")
    parser.add_argument("run", nargs="?", type=int, help="1-based run number, defaults to last")
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--check", action="store_true", help="check all records without running code")
    action.add_argument("--source", action="store_true", help="print code instead of recorded output")
    action.add_argument("--run", dest="execute", action="store_true", help="execute the selected trusted local script")
    args = parser.parse_args()
    if args.check:
        files = list((HERE / "evidence").glob("R*.md"))
        print(f"{sum(len(read_runs(p)) for p in files)} runs in {len(files)} records")
        return
    if not args.id or not re.fullmatch(r"R[1-9]\d*", args.id):
        parser.error("Choose an experiment such as R72")
    path = HERE / "evidence" / f"{args.id}.md"
    if not path.is_file():
        parser.error("No recorded run for this hypothesis")
    runs = read_runs(path)
    idx = len(runs) if args.run is None else args.run
    if not 1 <= idx <= len(runs):
        parser.error(f"Choose a run from 1 to {len(runs)}")
    _, _, code, recorded = runs[idx - 1]
    if not args.execute:
        print(code if args.source else recorded, end="")
        return
    if "bank(" in code and not (ROOT / ".bench-cache/gpqa.zip").is_file():
        parser.error("Local GPQA archive unavailable")
    if "dense.npz" in code:
        dense = ROOT / ".bench-cache/unified-c118a61078edc636b3ddadbed653fc375c470c7dcbe0630e9dc0708c0c7564a9/dense.npz"
        if not dense.is_file() or hashlib.sha256(dense.read_bytes()).hexdigest() != "056a095d221969669d4ccd26eb699a41762b65b4ba1bd183166c351f72b8eb3d":
            parser.error("Expected the original six-trajectory cache. See research/README.md")
    env = dict(os.environ, OPENBLAS_NUM_THREADS="1", VECLIB_MAXIMUM_THREADS="1", OMP_NUM_THREADS="1")
    result = subprocess.run([sys.executable, "-B", "-"], cwd=ROOT, input=code, env=env, text=True, stdout=subprocess.PIPE)
    print(result.stdout, end="")
    if result.returncode:
        raise SystemExit(result.returncode)
    same = result.stdout.strip() == recorded.strip()
    print("Exact stdout match" if same else "Output differs. Compare counts separately from timings.", file=sys.stderr)


if __name__ == "__main__":
    main()
