"""Prepare and verify the post-GPQA tasks. This module cannot start inference or a sandbox."""

import argparse
import hashlib
import json
import re
import subprocess
import tomllib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".bench-cache/transfer-v1"
PLAN = ROOT / "benchmark/transfer-v1.json"
TOKENIZER = (
    Path.home()
    / ".local/share/strata/Strata-data/models/qwen4-35b-a3b/metal/compact/hf/tokenizer-compat/tokenizer.json"
)
TB = "4070d6cef56a7d20cb5dc98d5e10ada88a6b9440"
DEEP = "0b9fabbb63b9104d678fe965e1632f2dd9eaa2ea"
NL = "781a1da1ee41fb8edb0bed22f586d69111610edf"
SMALL = "bac2249b870933b3719bb3cc8b947458afbfe0d9"
TB_REPO = "harbor-framework/terminal-bench"
DEEP_REPO = "datacurve-ai/deep-swe"
NL_REPO = "multimodal-art-projection/NL2RepoBench"
FILES = {
    "terminal-tree.json": (f"https://api.github.com/repos/{TB_REPO}/git/trees/{TB}?recursive=1", None),
    "deepswe.zip": (
        f"https://codeload.github.com/{DEEP_REPO}/zip/{DEEP}",
        "4585e50fb534a7db6c4dff6e3c325e37f37ef74915665919645d72501ad98920",
    ),
    "nl2repo.zip": (
        f"https://codeload.github.com/{NL_REPO}/zip/{NL}",
        "f75c95039f596b81b16d05765925e63e12ccc5467c4165679f0c479ed2c162d9",
    ),
    "smallmath.parquet": (
        f"https://huggingface.co/datasets/MathArena/smallmath/resolve/{SMALL}/data/train-00000-of-00001.parquet",
        "507cbe2532a985a96e16c55cfd9e0eba465b6bd0b01a66d54cea276b4872e2ea",
    ),
}


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def stamp(data):
    return sha(json.dumps(data, sort_keys=True, separators=(",", ":")).encode())


def check(ok, message):
    if not ok:
        raise ValueError(message)


def read(path, url, fetch, digest=None):
    if fetch and not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(path.suffix + ".part")
        subprocess.run(
            [
                "curl",
                "-fsSL",
                "--proto",
                "=https",
                "--retry",
                "2",
                "--max-time",
                "120",
                url,
                "-o",
                str(tmp),
            ],
            check=True,
        )
        tmp.replace(path)
    blob = path.read_bytes()
    check(not digest or sha(blob) == digest, f"Source mismatch: {path.name}")
    return blob


def terminal(fetch):
    """Filter the entire tagged task index by the authors' subcategory, never by task name."""
    tree = json.loads((CACHE / "terminal-tree.json").read_bytes())
    check(not tree["truncated"] and tree["sha"] == TB, "Wrong Terminal-Bench tag")
    entries = {item["path"]: item for item in tree["tree"] if item["type"] == "blob"}

    def get(path):
        prefix, task, rest = path.split("/", 2)
        check(
            prefix == "tasks" and ".." not in path.split("/") and re.fullmatch(r"[a-z0-9-]+", task), path
        )
        target = (
            CACHE / "terminal" / (task + ".toml") if rest == "task.toml" else CACHE / "tb-files" / path
        )
        blob = read(target, f"https://raw.githubusercontent.com/{TB_REPO}/{TB}/{path}", fetch)
        oid = hashlib.sha1(f"blob {len(blob)}\0".encode() + blob).hexdigest()
        check(oid == entries[path]["sha"], path)
        return path, blob

    metadata = sorted(p for p in entries if re.fullmatch("tasks/[^/]+/task.toml", p))
    check(len(metadata) == 66, "Incomplete Terminal-Bench release")
    tasks = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for path, blob in pool.map(get, metadata):
            meta = tomllib.loads(blob.decode())
            if meta["metadata"].get("subcategory") == "Math":
                tasks[path.split("/")[1]] = {"task.toml": blob}
        check(len(tasks) == 2, "Unexpected math subset")
        paths = [
            p
            for p in entries
            if p.startswith(tuple(f"tasks/{t}/" for t in tasks))
            and not p.endswith("/task.toml")
            and "/solution/" not in p
        ]
        for path, blob in pool.map(get, paths):
            _, task, key = path.split("/", 2)
            tasks[task][key] = blob
    return tasks


def archive(name, revision, folder):
    """Read pinned task data as bytes. Never extract executables or expose reference solutions."""
    with ZipFile(CACHE / name) as z:
        check(z.comment.decode() == revision, name)
        prefix = z.namelist()[0].split("/")[0] + "/" + folder + "/"
        tasks = {}
        for path in z.namelist():
            if path.startswith(prefix) and not path.endswith("/") and "/solution/" not in path:
                task, _, key = path[len(prefix) :].partition("/")
                if key:
                    tasks.setdefault(task, {})[key] = z.read(path)
    return tasks


def put(path, payload):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")
    tmp.replace(path)


def prepare(fetch=False):
    import duckdb
    from tokenizers import Tokenizer

    for name, (url, digest) in FILES.items():
        read(CACHE / name, url, fetch, digest)
    tb = terminal(fetch)
    ds = archive("deepswe.zip", DEEP, "tasks")
    nl = archive("nl2repo.zip", NL, "test_files")
    check(len(ds) == 113 and len(nl) == 104, "Incomplete Python releases")
    tok = Tokenizer.from_file(str(TOKENIZER))
    profile = json.loads((ROOT / "benchmark/unified-budget.json").read_bytes())
    queues = {}
    prompts = {}
    template = "<|im_start|>system\nReasoning effort is set to high.<|im_end|>\n<|im_start|>user\n{}<|im_end|>\n<|im_start|>assistant\n<think>"

    def record(group, task, text, **fields):
        key = f"{group}/{task}"
        check(key not in prompts and text.strip() and re.fullmatch(r"[a-zA-Z0-9_.-]+", task), key)
        ids = tok.encode(template.format(text)).ids
        check(ids[-1] == 248068, "Incompatible Qwen template")
        prompts[key] = text
        return dict(id=task, input=len(ids), **fields)

    for group, bank, repo, rev, folder in (
        ("terminal", tb, TB_REPO, TB, "tasks"),
        ("deepswe", ds, DEEP_REPO, DEEP, "tasks"),
        ("nl2repo", nl, NL_REPO, NL, "test_files"),
    ):
        tasks, identities = [], {}
        for task, files in sorted(bank.items()):
            if group == "nl2repo":
                for filename in ("test_commands.json", "test_files.json"):
                    check(isinstance(json.loads(files[filename]), list), task)
                n = int(files["test_case_count.txt"])
                check(n > 0, task)
                item = record(group, task, files["start.md"].decode(), tests=n)
            else:
                meta = tomllib.loads(files["task.toml"].decode())
                m = meta["metadata"]
                if group == "deepswe":
                    if m["language"] != "python":
                        continue
                    check(meta["environment"]["docker_image"].endswith("-v1.1"), task)
                check(
                    meta["verifier"]["environment_mode"] == "separate" and "tests/test.sh" in files, task
                )
                env = meta["environment"]
                item = record(
                    group,
                    task,
                    files["instruction.md"].decode(),
                    title=m.get("display_title", "Coq" if "coq" in m.get("tags", []) else "Lean 4"),
                    ramMiB=env["memory_mb"],
                    diskMiB=env["storage_mb"],
                    seconds=int(meta["agent"]["timeout_sec"]),
                )
            tasks.append(item)
            identities[task] = {k: sha(v) for k, v in files.items()}
        queues[group] = {
            "source": f"https://github.com/{repo}/tree/{rev}/{folder}",
            "digest": stamp(identities),
            "tasks": tasks,
        }
    check(len(queues["deepswe"]["tasks"]) == 34, "Python subset drift")
    check(sum(t["tests"] for t in queues["nl2repo"]["tasks"]) == 25640, "NL2Repo test count drift")

    # Separate external reference. Only the problem and a fixed instruction enter the prompt.
    rows = (
        duckdb.connect(config={"threads": 1})
        .execute(
            "select problem_idx, level, problem, answer from read_parquet(?) order by level, problem_idx",
            [str(CACHE / "smallmath.parquet")],
        )
        .fetchall()
    )
    levels, keys = [], {}
    for level in range(1, 7):
        tasks = []
        for idx, difficulty, problem, answer in rows:
            if difficulty != level:
                continue
            check(re.fullmatch(r"-?[0-9]+", answer), f"Invalid integer for {idx}")
            question = problem + "\n\nGive your final answer as a single integer inside \\boxed{}."
            tasks.append(record("smallmath", str(idx), question))
            keys[str(idx)] = int(answer)
        check(len(tasks) == 100, "Incomplete difficulty level")
        levels.append(tasks)
    check(len(keys) == len(rows) == 600, "Unexpected SmallMath release")
    check(
        max(t["input"] for level in levels for t in level) + 4096 <= profile["context"], "Context overflow"
    )
    manifest = {
        "version": 1,
        "status": "selection-required",
        "variants": [],
        "context": profile["context"],
        "tokenizer": sha(TOKENIZER.read_bytes()),
        "promptDigest": stamp(prompts),
        "qwen": "https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/c93e56b88723044caa5fb44d752795e41f7a0cc8/README.md#benchmark-results",
        "chart": "https://qianwen-res.oss-cn-beijing.aliyuncs.com/qwen4-35ba3b/score.png",
        "panels": queues,
        "independent": {
            "source": f"https://huggingface.co/datasets/MathArena/smallmath/tree/{SMALL}",
            "output": 4096,
            "counts": [len(level) for level in levels],
            "keyDigest": stamp(keys),
            "maxInput": max(t["input"] for level in levels for t in level),
        },
    }
    return manifest, prompts, keys, levels


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--fetch", action="store_true", help="Download missing pinned inputs only")
    cli.add_argument(
        "--stage", action="store_true", help="Materialize the verified catalog and private inputs"
    )
    args = cli.parse_args()
    manifest, prompts, keys, levels = prepare(args.fetch)
    if PLAN.exists():
        check(
            json.loads(PLAN.read_bytes()) == manifest, "Transfer manifest drift. Review before versioning."
        )
    if args.stage:
        # A local preview reads one statement without parsing the entire private bank.
        preview = CACHE / "preview"
        preview.mkdir(exist_ok=True)
        for key, text in prompts.items():
            if not key.startswith("smallmath/"):
                put(
                    preview / (key.replace("/", "-") + ".json"),
                    {"plan": manifest["promptDigest"], "prompt": text},
                )
        put(CACHE / "prompts.json", {"digest": manifest["promptDigest"], "items": prompts})
        put(CACHE / "smallmath-keys.json", keys)
        put(CACHE / "smallmath-index.json", levels)
        if not PLAN.exists():
            put(PLAN, manifest)
    else:
        check(
            PLAN.exists()
            and json.loads((CACHE / "prompts.json").read_bytes())["items"] == prompts
            and json.loads((CACHE / "smallmath-keys.json").read_bytes()) == keys
            and json.loads((CACHE / "smallmath-index.json").read_bytes()) == levels,
            "Run --stage first",
        )
    print("Transfer catalog verified. No variants admitted or inference scheduled.")
    for name, panel in manifest["panels"].items():
        lengths = [t["input"] for t in panel["tasks"]]
        print(
            name,
            len(lengths),
            "tasks, input range",
            min(lengths),
            max(lengths),
            "fits with 4096 output",
            sum(n + 4096 <= manifest["context"] for n in lengths),
        )
    print("Independent SmallMath", manifest["independent"]["counts"])
