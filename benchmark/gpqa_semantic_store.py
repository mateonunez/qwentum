"""Optional local PostgreSQL mirror. One transaction, no benchmark text, prompts or keys."""
import json
import os
import subprocess
from pathlib import Path

from transfer import check, stamp


def payload(rows, votes, receipt):
    check(receipt["records"] == stamp(rows) and receipt["votes"] == stamp(votes), "Audit digest drift")
    for row in rows:
        meta = {k: row[k] for k in ("source", "trial", "lane", "arm", "question", "strict",
                                     "evidence", "stream", "basis", "case")}
        decision = {k: row[k] for k in ("interpretation", "semantic", "reviewers", "ballot")}
        batch = votes.get(row["case"], {})
        check(stamp(batch) == row["ballot"], "Unbound reading")
        yield dict(rule=receipt["rule"], **meta, **decision, ballot_id=stamp([row["case"], batch]),
                   reasons={name: x["reason"] for name, x in batch.items()})


def persist(socket, rows, votes, receipt):
    check(socket.is_absolute() and socket.resolve() == socket and socket.is_dir()
          and socket.stat().st_uid == os.getuid() and not socket.stat().st_mode & 0o077,
          "Expected private socket directory")
    sql = Path(__file__).with_name("gpqa_semantics.sql").read_text()
    # COPY sees only hex. No untrusted answer can become a psql command or delimiter.
    data = "\n".join(json.dumps(x).encode().hex() for x in payload(rows, votes, receipt))
    check(data and sql.count("-- PAYLOAD") == 1, "Missing audit batch")
    cmd = ["psql", "-X", "-w", "-q", "-v", "ON_ERROR_STOP=1",
           "-h", str(socket), "-p", "55476", "-d", "qwentum"]
    env = {k: v for k, v in os.environ.items() if not k.startswith("PG")}
    subprocess.run(cmd, check=True, text=True, timeout=60, env=env, input=sql.replace("-- PAYLOAD", data))
