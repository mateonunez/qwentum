"""Descriptive replay on existing panels. No fitting, generation or timing claims."""

import json
from h38_interference import inputs, quantize, LIB, read, np
from collections import Counter


def replay():
    h, _, c, _, b, u, _ = inputs()
    risk = h[:, 0] @ (u - quantize(c, b)[1])
    public = LIB.parent / "public"
    panels = read(public / "dimension-unified.json")["panels"]
    for p, file in zip(panels[:2], ["short-queue", "long-extension-v1"], strict=True):
        s = read(public / f"dimension-{file}.json")["panels"][0]
        assert p["ids"] == s["ids"] and p["budget"] == s["budget"]
        arms = {a["name"]: a["rows"] for a in p["arms"] + s["arms"]}
        names = ["H7.2", "H7-3D", "H31"]
        cases = list(zip(*(arms[n] for n in names), strict=True))
        assert len(cases) == len(p["ids"]) and all(
            len({r["others"] for r in case}) == 1 for case in cases
        )
        z = [
            (a["stopLogit"] - b["stopLogit"] - risk.mean()) / risk.std()
            for a, _, b in cases
        ]
        for mode in names + ["direct", "inverse"]:
            routes = (
                [names.index(mode) for _ in z]
                if mode in names
                else [
                    0 if x < -1 else 1 if x > 1 else 2
                    for x in np.array(z) * (1 if mode == "direct" else -1)
                ]
            )
            rows = [case[i] for case, i in zip(cases, routes, strict=True)]
            yield dict(
                panel=p["name"],
                mode=mode,
                counts=Counter(r["status"] for r in rows),
                reasoning=sum(r["reasoning"] for r in rows),
                routes=Counter(names[i] for i in routes),
                hits=[
                    i
                    for i, r in zip(p["ids"], rows, strict=True)
                    if r["status"] == "correct"
                ],
            )


if __name__ == "__main__":
    print(json.dumps(list(replay()), indent=2))
