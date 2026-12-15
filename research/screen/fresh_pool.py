"""Prepare private MMLU-Redux 2.0 groups for external replication, without inference.

Use Python with pyarrow==25.0.1 and the local GPQA archive. Run
`python3 -B research/screen/fresh_pool.py --fetch` or supply --sources DIR
containing the two pinned <subject>.arrow files. Set QWENTUM_GPQA_PASSWORD
privately or enter the archive password when prompted.

Edinburgh DAWG, https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0
CC BY 4.0, https://doi.org/10.57967/hf/3469, https://arxiv.org/abs/2406.04127.
Selection and filtering are local. Matching the recorded GPQA stems cannot
rule out paraphrases, unrelated exposure or pretraining contamination.
"""

import argparse
import csv
import getpass
import hashlib
import io
import json
import os
from pathlib import Path
import re
import tempfile
import unicodedata
import urllib.request
import zipfile


CACHE = Path(__file__).resolve().parents[2] / ".bench-cache"
DATASET = "edinburgh-dawg/mmlu-redux-2.0"
REVISION = "372ea425445d51e1ba1188c56e5e893f8138621f"
SOURCES = {
    "college_mathematics": (29288, "86d49192ad35f31bf9666ee194d43d3b852dd52f7463474e8b7b1d691e86cc37"),
    "college_physics": (37184, "9877df1697482b5c1add4f1e0169e96ca7413aac9a361d599b23bf3d2cfc7a6a"),
}
EXTENDED = "0926ee24949d02ed6748eb75a2611546c34479e30ddc42efd01d6f1681aaa48a"
VERSION = "qwentum.redux.pool.v1"
VISUAL = re.compile(
    r"\b(?:image|photo|diagram|exhibit|figure|fig|table|graph|below|picture|chart|shown|includegraphics)\b"
    r"|https?://|<\||<img\b|!\[|\ufffd"
)


def canonical(data):
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def normalize(text):
    if not isinstance(text, str):
        return ""
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


def group(text):
    return sha(("stem-v1\0" + normalize(text)).encode())


def eligible(row):
    options = row.get("choices")
    if row.get("error_type") != "ok" or not isinstance(options, list) or len(options) != 4:
        return False
    fields = [normalize(row.get("question")), *map(normalize, options)]
    return len(set(fields[1:])) == 4 and all(
        re.search(r"\w", s) and s not in {"n/a", "null", "unknown"} and not VISUAL.search(s)
        for s in fields
    )


def collisions(stems, archived):
    # Discard both copies of a duplicate, even if only one carries a clean label.
    # A conservative second pass also excludes closely related wording.
    def shingles(stem):
        return {stem[i:i + 5] for i in range(len(stem) - 4)} or {stem}

    seen = [shingles(s) for s in archived]
    blocked = set()
    for i, stem in enumerate(stems):
        row = shingles(stem)
        for j, other in enumerate(seen):
            # Character five-gram Jaccard similarity >= 0.70.
            if 17 * len(row & other) >= 7 * (len(row) + len(other)):
                blocked.add(i)
                if j >= len(archived):
                    blocked.add(j - len(archived))
        seen.append(row)
    return blocked


def select(sources, exposed):
    archived = [normalize(q) for q in exposed]
    if not archived or "" in archived or len(archived) != len(set(archived)):
        raise ValueError("Invalid archive")
    if set(sources) != set(SOURCES):
        raise ValueError("Missing or unexpected subject")
    rows = [(subject, row) for subject in sorted(sources) for row in sources[subject]]
    excluded = collisions([normalize(row.get("question")) for _, row in rows], archived)
    available = {subject: [] for subject in SOURCES}
    for i, (subject, row) in enumerate(rows):
        if i not in excluded and eligible(row):
            available[subject].append(group(row["question"]))

    # Rank hashes only. Source order, options, labels and model outputs have no role.
    def rank(g):
        return sha((VERSION + "/" + g).encode())

    def entry(prefix, g):
        return {"id": prefix + g[:20], "group": g}

    groups = {"exposed": [entry("prior", group(q)) for q in sorted(archived)], "validation": [], "repeat": []}
    strata = {}
    for subject, hashes in available.items():
        if len(hashes) < 20:
            raise ValueError("Insufficient independent groups")
        for i, g in enumerate(sorted(hashes, key=rank)[:20]):
            record = entry("redux", g)
            groups["repeat" if i % 2 else "validation"].append(record)
            strata[record["id"]] = subject
    for phase in ("validation", "repeat"):
        groups[phase].sort(key=lambda row: rank(row["group"]))
    flat = [row for phase in groups.values() for row in phase]
    if any(len({row[field] for row in flat}) != len(flat) for field in ("group", "id")):
        raise ValueError("Duplicate group identity")
    return {
        "version": VERSION, "dataset": DATASET, "revision": REVISION, "archive": EXTENDED,
        "sources": {name: pin for name, (_, pin) in SOURCES.items()},
        "eligible": {name: len(values) for name, values in available.items()},
        "strata": strata, "selection": sha(canonical(groups)), **groups,
    }


def archived_stems():
    password = os.environ.get("QWENTUM_GPQA_PASSWORD") or getpass.getpass("GPQA archive password: ")
    with zipfile.ZipFile(CACHE / "gpqa.zip") as archive:
        with archive.open("dataset/gpqa_extended.csv", pwd=password.encode()) as stream:
            data = stream.read(8 * 1024 * 1024)
    if sha(data) != EXTENDED:
        raise ValueError("GPQA digest mismatch")
    stems = [r["Question"] for r in csv.DictReader(io.StringIO(data.decode("utf-8-sig")))]
    if len(stems) != 546:
        raise ValueError("Incomplete archive")
    return stems


def read_subject(subject, directory):
    import pyarrow as pa

    if pa.__version__ != "25.0.1":
        raise ValueError("Expected pyarrow==25.0.1")
    size, pin = SOURCES[subject]
    url = f"https://huggingface.co/datasets/{DATASET}/resolve/{REVISION}/{subject}/data-00000-of-00001.arrow"
    source = (directory / (subject + ".arrow")).open("rb") if directory else urllib.request.urlopen(url, timeout=30)
    with source as f:
        data = f.read(size + 1)
    if len(data) != size or sha(data) != pin:
        raise ValueError("MMLU-Redux digest mismatch")
    # Do not materialize answers, rationales or annotations beyond the clean flag.
    options = pa.ipc.IpcReadOptions(included_fields=[0, 1, 3])
    table = pa.ipc.open_stream(data, options=options).read_all()
    if table.column_names != ["question", "choices", "error_type"] or table.num_rows != 100:
        raise ValueError("Unexpected source schema")
    return table.to_pylist()


def store(pool, directory):
    directory.mkdir(mode=0o700, exist_ok=True)
    if directory.is_symlink() or directory.stat().st_mode & 0o077:
        raise ValueError("Private output directory required")
    target = directory / "pool.json"
    payload = canonical(pool) + b"\n"
    with tempfile.NamedTemporaryFile(dir=directory) as tmp:
        tmp.write(payload)
        tmp.flush()
        try:
            os.link(tmp.name, target)
        except FileExistsError:
            if (target.is_symlink() or not target.is_file() or target.stat().st_mode & 0o077
                    or target.stat().st_size != len(payload) or target.read_bytes() != payload):
                raise ValueError("Existing reservation differs or is unsafe") from None


def main():
    parser = argparse.ArgumentParser(description="Reserve an external replication pool. No model or scoring.")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--sources", type=Path)
    source.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    exposed = archived_stems()
    pool = select({name: read_subject(name, args.sources) for name in SOURCES}, exposed)
    store(pool, CACHE / "confirmation-pool-v1")
    print(json.dumps({
        "selection": pool["selection"], "eligible": pool["eligible"],
        **{phase: len(pool[phase]) for phase in ("exposed", "validation", "repeat")},
    }))


if __name__ == "__main__":
    main()
