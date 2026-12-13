"""P028 on the full Qwen4 Compact head. Offline Q8 streaming, no engine or weight writes."""

import hashlib
import json
import struct
import time
from pathlib import Path

import numpy as np

from research.screen.ceilings import archive_tokens, pack
from research.screen.challengers import GGUF, OFFSET, unit

ROOT = Path(__file__).resolve().parents[2]
DENSE = (
    ROOT
    / ".bench-cache/unified-c118a61078edc636b3ddadbed653fc375c470c7dcbe0630e9dc0708c0c7564a9/dense.npz"
)
V, D, BATCH = 248320, 2048, 512
SEED = 20261213
Q8 = np.dtype([("s", "<f2"), ("v", "i1", 32)])


def offsets(f):
    header = f.read(OFFSET)

    def address(name, code):
        key = struct.pack("<Q", len(name)) + name.encode()
        if header.count(key) != 1:
            raise ValueError(name)
        *shape, offset = struct.unpack_from(
            "<IQQIQ", header, header.index(key) + len(key)
        )
        if shape != [2, D, V, code]:
            raise ValueError((name, shape))
        return OFFSET + offset

    return address("output.weight", 8), address("token_embd.weight", 30)


def decode(raw):
    a = np.frombuffer(raw, Q8)
    return (a["s"].astype("f4")[:, None] * a["v"]).reshape(-1, D)


def chunks(f, start, digest, pause):
    f.seek(start)
    for i in range(0, V, BATCH):
        if i % (16 * BATCH) == 0:
            path = ROOT / "public/dimension-gpqa-focus-v1.json"
            if (
                path.exists()
                and json.loads(path.read_text()).get("resources", {}).get("pressure")
                == "critical"
            ):
                raise RuntimeError("Defer this scan under critical memory pressure")
        n = min(BATCH, V - i)
        raw = f.read(n * 2176)
        if len(raw) != n * 2176:
            raise ValueError("Incomplete output head")
        digest.update(raw)
        yield i, decode(raw)
        time.sleep(pause)


def principal(gram):
    # Deterministic subspace iteration with a convergence and gap check.
    q = np.random.default_rng(SEED).standard_normal((len(gram), 16)).astype("f4")
    for step in range(160):
        q = np.linalg.qr(gram @ q)[0]
        if step % 5 == 4:
            vals, vec = np.linalg.eigh(q.T @ (gram @ q))
            axes = q @ vec[:, -3:][:, ::-1]
            lam = vals[-3:][::-1]
            res = np.linalg.norm(gram @ axes - axes * lam, axis=0) / lam
            if res.max() < 5e-6 and vals[-3] - vals[-4] > 1e-4 * vals[-3]:
                axes *= np.sign(axes[np.argmax(abs(axes), axis=0), np.arange(3)])
                return axes.astype(float), {
                    "steps": step + 1,
                    "eigenvalues": vals[-4:][::-1].tolist(),
                    "relativeResidual": res.tolist(),
                }
            time.sleep(0.01)
    raise RuntimeError("Unresolved eigenspace")


def ring(points, n=4):
    """HEALPix RING pixel for each nonzero direction, zero based."""
    v = unit(points)
    z = v[:, 2]
    a = np.abs(z)
    tt = np.mod(np.arctan2(v[:, 1], v[:, 0]) * 2 / np.pi, 4)
    out = np.empty(len(v), int)
    mid = a <= 2 / 3
    jp = np.floor(n * (0.5 + tt[mid] - 0.75 * z[mid])).astype(int)
    jm = np.floor(n * (0.5 + tt[mid] + 0.75 * z[mid])).astype(int)
    r = n + 1 + jp - jm
    j = ((jp + jm - n + ((1 + r) % 2) + 1) // 2) % (4 * n)
    out[mid] = 2 * n * (n - 1) + 4 * n * (r - 1) + j
    tt = tt[~mid]
    f = tt - np.floor(tt)
    size = n * np.sqrt(3 * (1 - a[~mid]))
    r = (np.floor(f * size) + np.floor((1 - f) * size)).astype(int) + 1
    j = np.floor(tt * r).astype(int) % (4 * r)
    out[~mid] = np.where(z[~mid] > 0, 2 * r * (r - 1), 12 * n * n - 2 * r * (r + 1)) + j
    return out


def projection(f, start):
    h = hashlib.sha256()
    gram = np.zeros((D, D), dtype="f4")
    tmp = np.empty_like(gram)
    for _, w in chunks(f, start, h, 0.11):
        np.matmul(w.T, w, out=tmp)
        gram += tmp
    del tmp
    axes, stats = principal(gram)
    del gram
    rnd = np.linalg.qr(np.random.default_rng(SEED + 1).standard_normal((D, 3)))[0]
    points = np.empty((V, 6))
    all_axes = np.column_stack([axes, rnd])
    check = hashlib.sha256()
    for i, w in chunks(f, start, check, 0.025):
        points[i : i + len(w)] = w @ all_axes
    if check.digest() != h.digest() or not np.isfinite(points).all():
        raise ValueError("Unstable head")
    stats["headSHA256"] = h.hexdigest()
    stats["energy3"] = float(np.sum(points[:, :3] ** 2))
    return stats, axes, rnd, points


def rows(f, start, ids, embedding=False):
    width = 4096 if embedding else 2176
    out = np.empty((len(ids), D), dtype="f4")
    for j, key in enumerate(ids):
        f.seek(start + width * int(key))
        raw = f.read(width)
        if embedding:
            out[j] = (np.frombuffer(raw, "<u2").astype("<u4") << 16).view("<f4")
        else:
            out[j] = decode(raw)[0]
    return out


def atlas(points):
    cells = ring(points)
    norms = np.linalg.norm(points, axis=1)
    order = np.lexsort((np.arange(len(points)), -norms, cells))
    counts = np.bincount(cells, minlength=192)
    cache = np.full((192, 4), -1)
    for i, chunk in enumerate(np.split(order, np.cumsum(counts)[:-1])):
        cache[i, : min(4, len(chunk))] = chunk[:4]
    return cache


def score(f, output, embedding, seq, cache, axes):
    table = rows(f, output, cache.clip(min=0).ravel()).reshape(192, 4, D)
    ids = np.unique(seq)
    e = unit(rows(f, embedding, ids))
    result = []
    with np.load(DENSE, allow_pickle=False) as data:
        states = data["h"]
    for s, hs in zip(seq, states, strict=True):
        h = unit(hs[:511].astype(float))
        z = h + e[np.searchsorted(ids, s[:511])]
        dv = (h - np.roll(h, 1, axis=0)) / 2
        dv[0] = 0
        q = ring(z @ axes)
        stable = (q == ring((z + dv) @ axes)) & (q == ring((z - dv) @ axes))
        candidates = cache[q]
        stable[0] = False
        valid = candidates >= 0
        logits = np.full((511, 4), -np.inf)
        slopes = np.zeros_like(logits)
        for j in range(4):
            w = table[q, j]
            logits[:, j] = np.einsum("ij,ij->i", w, z)
            slopes[:, j] = np.einsum("ij,ij->i", w, dv)
        logits[~valid] = -np.inf
        first = logits.argmax(axis=1)
        stable &= (
            (first == (logits + slopes).argmax(axis=1))
            & (first == (logits - slopes).argmax(axis=1))
            & valid.any(axis=1)
        )
        choice = candidates[np.arange(511), first]
        covered = (candidates == s[1:, None]).any(axis=1)
        hits = choice == s[1:]
        gap = np.sort(logits, axis=1)
        margin = np.full(len(hits), -np.inf)
        multi = valid.sum(axis=1) > 1
        margin[multi] = gap[multi, -1] - gap[multi, -2]
        high = np.argsort(-margin, kind="stable")[: int(stable.sum())]
        result.append(
            {
                "eligible": int(valid.any(axis=1).sum()),
                "covered": int(covered.sum()),
                "oracle": pack(s, covered.__getitem__),
                "top1": int(hits.sum()),
                "stableOffers": int(stable.sum()),
                "stableHits": int(hits[stable].sum()),
                "matchedMarginHits": int(hits[high].sum()),
                "self": int((choice == s[:-1]).sum()),
                "anywhere": int(np.isin(s[1:], cache).sum()),
            }
        )
    return {
        "occupied": int((cache[:, 0] >= 0).sum()),
        "stored": int((cache >= 0).sum()),
        "perTrace": result,
        "total": {k: sum(r[k] for r in result) for k in result[0]},
    }


def main():
    digest, seq = archive_tokens()
    with GGUF.open("rb") as f:
        output, embedding = offsets(f)
        stats, axes, rnd, points = projection(f, output)
        result = {"archive": digest, "seed": SEED, "projection": stats}
        for name, p, b in (
            ("primary", points[:, :3], axes),
            ("random", points[:, 3:], rnd),
        ):
            result[name] = score(f, output, embedding, seq, atlas(p), b)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
