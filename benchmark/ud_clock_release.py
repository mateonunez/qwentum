"""Model-free confirmation checks and operator admission. Never dispatch the pilot."""
import json
import os
import re
import subprocess
from pathlib import Path
from types import SimpleNamespace

import ud_clocks as u
import ud_clock_panel as panel
import ud_clock_pilot as pilot
from transfer import check, sha, stamp
from transfer_night import read

PIN = read(u.HERE / "redux-clock-release-v1.json")
CHECKS = ("independent", "checkedBeforeExposure", "priorUse", "paraphrases")


def operator():
    actual = {name: u.metal.digest(u.HERE / name) for name in ("ud_clocks.py", "ud_clock_release.py")}
    check(actual == PIN["operator"] and read(u.HERE / "redux-clock-release-v1.json") == PIN,
          "Release operator changed")
    return stamp(PIN)


def protocol_sources(files):
    # The paused pilot and its two panels predate the CLI change. Only this exact
    # parent can reproduce the old protocol hash. The operator is pinned separately.
    operator()
    if (u.BASE / "r1").exists() and sha(u.saved_seal(1).encode()) == PIN["retiredSealHash"]:
        check(files["ud_clocks.py"] == PIN["operator"]["ud_clocks.py"], "Launcher changed")
        return {**files, "ud_clocks.py": PIN["previousLauncher"]}
    return {**files, "ud_clock_release.py": PIN["operator"]["ud_clock_release.py"]}


def current():
    n = u.latest()
    target = u.BASE / f"r{n}" / "reviewed"
    if n and sha(u.saved_seal(1).encode()) == PIN["retiredSealHash"]:
        check(n == 1 and target.is_dir() and not target.is_symlink(), "Retired panel requires reviewed r2")
        plan, seal = panel.panel()
        check(sha(seal.encode()) == PIN["reviewedSealHash"], "Reviewed r2 seal changed")
        return plan, seal
    if target.exists() or target.is_symlink():
        return panel.panel()
    return u.inspect()


def study():
    u.unused(u.PRIOR)
    u.check_history()
    plan, seal = current()
    design = plan["design"]
    audit = design.get("panelReview")
    parent = design["previous"] if audit else seal
    if not audit:
        check(u.manifest(u.pool.reserve(u.BASE / "sources"), u.prompts(plan)[1], design["picked"],
                         design["revision"], design["previous"]) == plan, "Selection changed")
    folder = u.private(u.BASE / f"r{u.latest()}" / "pilot")
    packet = read(u.private(folder / "plan.json"))
    jobs = pilot.schedule(plan, packet["groups"])
    check(packet["seal"] == stamp({k: v for k, v in packet.items() if k != "seal"}) and
          packet["parent"] == parent and packet["id"] == pilot.ID and
          (not audit or packet["seal"] == audit["pilot"]) and
          packet["implementation"] == u.metal.digest(Path(pilot.__file__)) and
          packet["diagnostic"] == u.metal.digest(u.ROOT / "research/screen/confirmationEndpoints.js") and
          packet["jobs"] == stamp(jobs) and len(jobs) == packet["trials"] and
          len(packet["groups"]) == pilot.SIZE, "Pilot contract changed")
    for key in ("group", "seed"):
        unique = {r[key] for r in packet["groups"]}
        check(len(unique) == pilot.SIZE and unique.isdisjoint(r[key] for p in u.PHASES for r in plan[p]),
              "Pilot overlap")
    expected = dict(study=plan["id"], revision=design["revision"],
                    groups={phase: len(plan[phase]) for phase in u.PHASES},
                    seal=seal, registry=plan["registry"], exposure=plan["exposure"],
                    operator=operator(), pilot=packet["seal"],
                    scope="Independent pre-outcome review of prior use and paraphrases, including "
                          "both phases, excluded groups and the pilot. Sign only if no conflict remains.")
    return plan, expected, folder / "run", packet, jobs


def request(path, expected):
    target = path.absolute()
    u.private(target.parent)
    form = dict(expected, reviewer="", **dict.fromkeys(CHECKS, False))
    with open(target, "x", encoding="utf-8", opener=lambda name, flags: os.open(name, flags, 0o600)) as f:
        f.write(json.dumps(form, indent=2) + "\n")


def unique_fields(pairs):
    check(len(dict(pairs)) == len(pairs), "Duplicate attestation field")
    return dict(pairs)


def signed_review(path, fingerprint, expected):
    key = fingerprint.upper()
    check(re.fullmatch(r"[A-F0-9]{40}(?:[A-F0-9]{24})?", key), "Full primary fingerprint required")
    own = subprocess.run(["git", "config", "--get", "user.signingkey"], cwd=u.ROOT,
                         capture_output=True, text=True, check=True).stdout.strip().upper()
    check(own and not key.endswith(own.removeprefix("0X").rstrip("!")), "Use an independent reviewer")
    path = u.private(path.absolute())
    sig = u.private(Path(str(path) + ".asc"))
    check(path.is_file() and sig.is_file() and max(path.stat().st_size, sig.stat().st_size) <= 16384,
          "Invalid review files")
    raw = path.read_bytes()
    result = subprocess.run(["gpg", "--no-options", "--batch", "--no-autostart", "--no-auto-key-retrieve",
                             "--no-auto-check-trustdb", "--status-fd", "1", "--assert-signer", key,
                             "--verify", str(sig), "-"], input=raw, capture_output=True, timeout=15)
    signatures = [line.split()[-1] for line in result.stdout.splitlines() if line.startswith(b"[GNUPG:] VALIDSIG ")]
    check(result.returncode == 0 and signatures == [key.encode()], "Unverified external signature")
    data = json.loads(raw, object_pairs_hook=unique_fields)
    check(isinstance(data, dict) and isinstance(data.get("reviewer"), str) and data["reviewer"].strip() and
          all(data.get(k) is True for k in CHECKS) and
          data == dict(expected, reviewer=data["reviewer"], **dict.fromkeys(CHECKS, True)),
          "Incomplete or stale independent review")
    return dict(**expected, signer=key, digest=sha(raw))


def progress(folder, packet):
    if not folder.exists() and not folder.is_symlink():
        return dict(state="prepared", completed=0)
    live = read(u.private(u.private(folder) / "live.json"))
    n = live["completed"]
    check(live["digest"] == packet["seal"] and type(n) is int and 0 <= n <= packet["trials"],
          "Pilot progress mismatch")
    if live["state"] == "complete":
        check(live["current"] is None and n == packet["trials"] and live["checks"]["parity"] is True and
              re.fullmatch("[a-f0-9]{64}", live["chain"]) and
              read(u.private(folder / "review.json")) == dict(purpose=pilot.ID, parent=packet["parent"],
                                                             pilot=packet["seal"]) and
              {p.name for p in folder.iterdir() if p.name.isdigit()} == {str(i) for i in range(n)},
              "Incomplete pilot evidence")
    return live


def replay(plan, folder, packet, jobs, live):
    """Recheck completed pilot receipts only at admission, before opening confirmation keys."""
    groups = packet["groups"]
    tok, bank = u.prompts(dict(validation=groups, repeat=[]))
    check(stamp(bank) == packet["inputs"], "Pilot prompts changed")
    sources = {s: u.pool.subject(s, u.BASE / "sources") for s in u.SPEC["sources"]}
    pilot.pilot_answers(groups, sources, bank)
    state = SimpleNamespace(folder=folder, tok=tok, bank=bank, protocol=packet["seal"], manifest=plan,
                            arms=plan["design"]["arms"], rows={}, peers={}, chain="",
                            plan=dict(digest=packet["seal"], context=u.SPEC["context"], execution=u.FLAGS,
                                      capture=True, turnCap=max(u.SPEC["caps"].values())))
    for job in jobs:
        pilot.ClockStudy.audit(state, job)
    check(not state.peers and state.chain == live["chain"] and pilot.checks(plan, state.rows) == live["checks"],
          "Pilot receipts changed")


def preflight(args):
    plan, expected, folder, packet, _ = study()
    live = progress(folder, packet)
    if args.review_request:
        u.unused(u.BASE)
        request(args.review_request, expected)
    if args.attestation:
        signed_review(args.attestation, args.reviewer_key, expected)
    return dict(seal=expected["seal"], revision=plan["design"]["revision"], trials=len(u.schedule(plan)),
                reviewScope=expected, requestCreated=bool(args.review_request),
                pilot=dict(state=live["state"], completed=live["completed"], trials=packet["trials"]),
                signature="verified" if args.attestation else "required",
                pilotReplay="required at admission", launched=False)


def admit(args):
    plan, expected, folder, packet, jobs = study()
    check(args.approve == expected["seal"], "Approval mismatch")
    live = progress(folder, packet)
    check(live["state"] == "complete", "Complete the separate technical pilot first")
    receipt = signed_review(args.attestation, args.reviewer_key, expected)
    receipt["pilotChain"] = live["chain"]
    if args.resume_session is None:
        u.unused(u.BASE)
    else:
        run = u.private(u.BASE / "run")
        prior = read(u.private(run / "live.json"))
        check(prior["digest"] == args.approve and prior["session"] == args.resume_session and
              prior["state"] in ("paused", "pressure", "storage", "power", "loop") and
              read(u.private(run / "review.json")) == receipt, "Stale session or changed review")
    replay(plan, folder, packet, jobs, live)
    return plan, expected["seal"], receipt
