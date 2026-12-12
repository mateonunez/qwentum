"""Exploratory follow-up at the middle of the earlier-start band."""

import json

from efficiency import LIB, configuration, digest, measure, now, save
from trajectory import LOCK


def lock():
    f = json.loads(LOCK.read_text())
    band = [i for i, s in enumerate(f["scores"]) if s["earlier"]]
    assert band == list(range(74, 127))
    angle = band[len(band) // 2]
    data = dict(
        phi=angle,
        config=configuration(angle)[0],
        forecast=digest(LOCK.read_bytes()),
        rule="Midpoint of the single band with an earlier stable start, allowing delays elsewhere.",
    )
    path = LIB / "earlier-plan.json"
    if not path.exists():
        save(path, dict(frozen=now(), **data))
    frozen = json.loads(path.read_text())
    assert all(frozen[k] == v for k, v in data.items())
    return angle


if __name__ == "__main__":
    measure("dev", dict(phi=lock()), "early-band", trace=True)
