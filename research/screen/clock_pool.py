"""Select the shared confirmation groups without opening the answer column."""
from collections import Counter, defaultdict
import json
import re
import urllib.request

from . import fresh_pool as pool

SPEC = json.loads((pool.CACHE.parent / "benchmark/redux-clock-v1.json").read_bytes())
PHASES = ("validation", "repeat")
HISTORY = {
    "confirmation-pool-v1/pool.json": "0a406efbbf466cc9a9c213b110295c2eefacafdbbcadbba6f3a44b6937c97d78",
    "ud-study-v1/key-replication-37-v1/study/panel.json": "fd53506e65565b38333dd364f6d34cd3e6845736b63a61992ac4841a575311e1",
    "transfer-v1/smallmath.parquet": "507cbe2532a985a96e16c55cfd9e0eba465b6bd0b01a66d54cea276b4872e2ea",
    "transfer-v1/prompts.json": "cea891fa680ca3cb662a4f7a1486d76d715f2756ebf59d523d8c1ed5b19516d2",
}
STOP = set("the an for find with where from what has and how it at is of in are a on if then be to by this that as or which following given let for".split())


def require(test, message):
    if not test:
        raise ValueError(message)


def subject(name, directory, *, fetch=False, grade=False):
    import pyarrow as pa

    require(pa.__version__ == "25.0.1" and name in SPEC["sources"], "Source reader mismatch")
    require((SPEC["source"], SPEC["revision"]) == (pool.DATASET, pool.REVISION), "Revision drift")
    path = directory / (name + ".arrow")
    require(path.resolve() == path, "Unsafe source")
    if fetch and not path.exists():
        url = f"https://huggingface.co/datasets/{pool.DATASET}/resolve/{pool.REVISION}/{name}/data-00000-of-00001.arrow"
        with urllib.request.urlopen(url, timeout=30) as f:
            data = f.read(1024 * 1024)
        require(pool.sha(data) == SPEC["sources"][name], "Download mismatch")
        with path.open("xb") as f:
            f.write(data)
    data = path.read_bytes()
    require(pool.sha(data) == SPEC["sources"][name], "Source digest mismatch")
    use = [0, 1, 2, 3] if grade else [0, 1, 3]
    options = pa.ipc.IpcReadOptions(included_fields=use)
    table = pa.ipc.open_stream(data, options=options).read_all()
    fields = ["question", "choices", "answer", "error_type"]
    require(table.column_names == [fields[i] for i in use] and table.num_rows == 100, "Schema drift")
    return table.to_pylist()


def archive():
    import pyarrow.parquet as pq

    paths = [pool.CACHE / key for key in HISTORY]
    for path, digest in zip(paths, HISTORY.values(), strict=True):
        require(path.resolve() == path and pool.sha(path.read_bytes()) == digest, "Prior exposure changed")
    old, study = [json.loads(p.read_bytes()) for p in paths[:2]]
    gpqa = pool.archived_stems()
    require({pool.group(q) for q in gpqa} == {x["group"] for x in old["exposed"]}, "GPQA mismatch")
    reserved = {x["group"] for phase in PHASES for x in old[phase]}
    reserved.update(x["group"] for x in study["inputs"])
    require(len(reserved) == 52 and not set(SPEC["sources"]).intersection(old["sources"]), "Pool overlap")
    math = pq.read_table(paths[2], columns=["problem"], use_threads=False)["problem"].to_pylist()
    transfer = list(json.loads(paths[3].read_bytes())["items"].values())
    require(len(math) == 600 and len(transfer) == 740, "Incomplete exposure history")
    prior = [row["question"] for name in sorted(pool.SOURCES)
             for row in pool.read_subject(name, paths[1].parents[1] / "sources")]
    require(reserved <= {pool.group(q) for q in prior}, "Prior Redux identities changed")
    english = (pool.CACHE.parent / "benchmark/english.txt").read_text().splitlines()
    require(len(english) == 48, "Missing baseline stems")
    return gpqa + math + transfer + prior + [s.split("|")[1] for s in english], reserved


def veto(stems, history):
    # Compare stems without option order. Reject both members of a near-duplicate pair.
    n = len(stems)
    blocked = set()
    for words, percent in ((True, 60), (False, 50)):
        index = defaultdict(list)
        sizes = []
        for i, s in enumerate(stems + history):
            features = (set(re.findall(r"[a-z0-9]+", s)) - STOP if words else
                        {s[k:k+5] for k in range(len(s)-4)} or {s})
            sizes.append(len(features))
            if words and len(features) < 3:
                continue
            hits = Counter(j for key in features for j in index.get(key, ()))
            for j, shared in hits.items():
                if shared * 100 >= percent * (sizes[i] + sizes[j] - shared):
                    blocked.add(j)
                    if i < n:
                        blocked.add(i)
            if i < n:
                for key in features:
                    index[key].append(i)
    return blocked


def select(sources, history, reserved, quota):
    rows = [(s, row) for s in sorted(sources) for row in sources[s]]
    norms = [pool.normalize(r.get("question")) for _, r in rows]
    blocked = veto(norms, [pool.normalize(s) for s in history])
    excluded = {pool.group(s) for s in history} | reserved
    available = {s: [] for s in sorted(sources)}
    for i, (s, r) in enumerate(rows):
        if i in blocked or not pool.eligible(r):
            continue
        key = pool.group(norms[i])
        if key in excluded or any("<|" in x or re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", x)
                                  for x in [r["question"], *r["choices"]]):
            continue
        available[s].append(key)
    rank = lambda g: pool.sha((SPEC["id"] + "/" + g).encode())
    groups = {phase: [] for phase in PHASES}
    for s, keys in available.items():
        require(len(keys) >= quota * 2, f"Insufficient eligible groups in {s} ({len(keys)})")
        for i, g in enumerate(sorted(keys, key=rank)[:2*quota]):
            groups[PHASES[i % 2]].append(dict(subject=s, group=g, id="clock" + g[:20]))
    selected = [x for group in groups.values() for x in group]
    require(len({x["id"] for x in selected}) == len(selected), "Duplicate assignment")
    for group in groups.values():
        group.sort(key=lambda x: rank("order/" + x["group"]))
    return dict(groups=groups, eligible={s: len(rows) for s, rows in available.items()},
                excluded=sorted(excluded))


def reserve(directory, fetch=False):
    history, reserved = archive()
    sources = {s: subject(s, directory, fetch=fetch) for s in SPEC["sources"]}
    return select(sources, history, reserved, SPEC["eachPhasePerSubject"])
