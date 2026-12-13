"""Private one-token capability check. No interventions, saved prompts or scored cases."""

import tempfile
from pathlib import Path

import unified as u
from efficiency import bank, configuration
from resource_budget import budget
from short_coupling import require


def check():
    prompt = bank("dev")[0][2]
    reference = u.load(u.LIVE.with_name("efficiency.json"))["arms"][0]["rows"][2]
    log = u.CACHE / "dev-router-38.log"

    def capture(_, z, sample):
        require(
            sample["emitted"] == 1
            and float(z[u.CLOSE]) == reference["start"]["close"]
            and u.digest(z[: u.CLOSE].tobytes() + z[u.CLOSE + 1 :].tobytes()) == reference["otherSha256"],
            "Instrumented dev prefix does not match the recorded original",
        )

    for routing in (True, False):
        with tempfile.TemporaryDirectory(dir=u.CACHE) as folder:
            target = Path(folder) / "dev.gguf"
            u.patched(target, configuration()[1])
            try:
                u.execute(
                    target,
                    [prompt],
                    "dev-router-38",
                    None,
                    context=u.CONTEXT,
                    limit=1,
                    on_sample=capture,
                    replay_from=u.OPEN,
                    replay_start=lambda: True,
                    router_probe=routing,
                )
            except RuntimeError:
                # A CLI flag can be supported on the standalone command only.
                message = log.read_text(errors="replace")[:2000]
                if not routing or "--dump-routing" not in message:
                    raise
                print("Serve rejected --dump-routing. Testing environment output alone.", flush=True)
                continue
            sizes = {
                p.name: p.stat().st_size
                for p in Path(folder).iterdir()
                if p.name.startswith(("moe", "routes")) and p.is_file()
            }
            print("Dev prefix matched", len(prompt), "tokens. Diagnostic bytes", sizes, flush=True)
            return dict(
                prefixMatched=True,
                bytes=sizes,
                routingFlag=routing,
                validatedRouter=False,
                status="pending",
                layer=38,
                updated=u.now(),
                resources=budget.snapshot(),
            )


if __name__ == "__main__":
    with u.guard():
        u.save(u.CACHE / "router-capability.json", check())
