"""Operator-only confirmation family. Publish progress, withhold grades until both phases finish."""
from concurrent.futures import ThreadPoolExecutor
import json
import re
import secrets
import time

import bench_baseline
import ud_clocks as u
from transfer import check, sha, stamp
from transfer_agent import CLOSE, EOS
from transfer_night import read
from ud_divergence import execute
from ud_round import process

runner = u.runner


def attest(plan, seal, path):
    raw = path.read_bytes()
    a = json.loads(raw)
    expected = dict(seal=seal, registry=plan["registry"], exposure=plan["exposure"])
    check(all(a.get(k) == v for k, v in expected.items()) and
          all(a.get(k) is True for k in ("checkedBeforeExposure", "priorUse", "paraphrases")) and
          isinstance(a.get("reviewer"), str) and a["reviewer"].strip(), "Independent audit required")
    # Identity and independence of the reviewer remain an external responsibility.
    return dict(**expected, digest=sha(raw))


def parity(original, tokens, t, replaced):
    intervene = len(original) > t and CLOSE not in original[:t+1] and original[t] not in EOS
    if intervene:
        check(tokens[:t+1] == original[:t] + [CLOSE] and replaced == original[t], "Clock prefix drift")
    else:
        check(tokens == original and replaced == -1, "Changed natural termination")


def submission(plan, seal, review, rows):
    """Each shared arm comes from exactly one native observation per question and budget."""
    trials = []
    for claim in plan["claims"]:
        spec = claim["plan"]
        roles = dict(reference=spec["reference"], control=spec["control"], candidate=spec["id"])
        if spec["control"] != "Deadline":
            roles["deadline"] = "Deadline"
        trial = {"id": spec["id"]}
        for phase in u.PHASES:
            trial[phase] = {}
            for lane, panel in plan["panels"].items():
                data, receipts = [], []
                for group in plan[phase]:
                    pair = dict(id=group["id"], group=group["group"])
                    for role, arm in roles.items():
                        metrics, receipt = rows[lane, group["id"], arm]
                        pair[role] = metrics
                        receipts.append(receipt)
                    data.append(pair)
                trial[phase][lane] = dict(environment=claim["environment"], protocol=panel["protocol"],
                                          implementation=spec["implementation"], split="fresh",
                                          cost="native", setupMs=0, receipt=stamp(receipts), rows=data)
        trials.append(trial)
    return dict(seal=seal, attestation=review, trials=trials)


class ClockStudy(u.c.first.Study):
    def __init__(self, plan, seal, jobs, review, deadline, resume):
        self.manifest, self.protocol, self.jobs, self.review = plan, seal, jobs, review
        self.plan = dict(digest=seal, context=u.SPEC["context"], execution=u.FLAGS,
                         capture=True, turnCap=max(u.SPEC["caps"].values()))
        self.folder, self.deadline = u.BASE / "run", deadline
        self.session = secrets.token_hex(16)
        self.charge = self.interrupted = None
        self.stopping = False
        self.rows, self.peers = {}, {}
        self.chain = ""
        self.tok, self.bank = u.prompts(plan, grade=True)
        self.weights = u.weights()
        self.arms = plan["design"]["arms"]
        if resume is None:
            check(not self.folder.exists(), "Use the paused session for resume")
            u.private(self.folder, True)
            runner.bind(self.folder / "review.json", review)
        else:
            self.restore(resume)
        self.publish("preparing")

    def restore(self, resume):
        path = u.private(self.folder)
        previous = read(u.private(path / "live.json"))
        n = previous["completed"]
        check(previous["digest"] == self.protocol and previous["session"] == resume and
              previous["state"] in ("paused", "pressure", "storage", "power", "loop") and
              read(u.private(path / "review.json")) == self.review and 0 <= n <= len(self.jobs),
              "Invalid paused session or review")
        current = previous["current"]
        check({p.name for p in path.iterdir() if p.name.isdigit()} ==
              {str(i) for i in range(n + int(current is not None))}, "Unaccounted attempts")
        for job in self.jobs[:n]:
            self.audit(job)
        check(previous["chain"] == self.chain, "Resume receipts changed")
        if current is not None:
            slot = u.private(path / str(n))
            check(current["index"] == n and n < len(self.jobs) and not (slot / "result.json").exists(),
                  "Cannot overwrite a completed trial")
            slot.rename(path / ("partial-" + secrets.token_hex(16)))

    def audit(self, job):
        index, arm, q = job["index"], job["variant"], job["id"]
        path = u.private(self.folder / str(index))
        for filename in ("result.json", "reasoning.json", "engine.log"):
            u.private(path / filename)
        log = (path / "engine.log").read_text()
        check("offloaded 37/42 layers to GPU" in log and all(
            re.search(r"llama_context: " + k + r"\s+= " + str(v) + r"\b", log)
            for k, v in (("n_ctx", self.plan["context"]), ("n_batch", u.FLAGS["batch"]),
                         ("n_ubatch", u.FLAGS["microBatch"]))), "Metal placement or context drift")
        question = dict(self.bank[q], cap=job["cap"])
        _, trace, receipt, loop = u.c.first.validated_trace(path, self.plan, job, self.protocol, question, self.tok)
        data = read(path / "result.json")
        tokens = trace["turns"][0]["tokenIds"]
        status = data["gpqaStatus"]
        early = data["replaced"] != -1
        check(receipt == data["seal"] and data["reward"] == int(status == "correct") and
              data["repeatTokens"] == bench_baseline.longest_repeat(tokens[:data["reasoning"]]) and
              data["wall"] >= data["active"] + data["verifySeconds"] >= data["active"] and
              (data["naturalEnd"] or len(tokens) == job["cap"]) and not set(EOS).intersection(tokens[:-1]) and
              data["reasoning"] == bench_baseline.record(self.tok, tokens, False, "")[1] and
              (job["clock"] >= 0 or not early), "Invalid clock receipt")
        # Each wall measurement already includes a cold load, the edit, decoding and grading.
        metrics = dict(status=status, emitted=len(tokens), reasoning=data["reasoning"],
                       early=early, loop=bool(loop or data["repeatTokens"] >= u.FLAGS["repeatHold"]),
                       ms=data["wall"] * 1000, activeMs=(data["active"] + data["verifySeconds"]) * 1000)
        lane = job["suite"].removeprefix("redux-")
        self.rows[lane, q, arm] = (metrics, receipt)
        self.chain = stamp([self.chain, receipt])
        self.peers[arm] = tokens, data["replaced"]
        if (index + 1) % len(self.arms) == 0:
            check(set(self.peers) == set(self.arms), "Incomplete matched group")
            original = self.peers["Original"][0]
            for name, t in self.manifest["panels"][lane]["clocks"].items():
                ids, replaced = self.peers[name]
                parity(original, ids, t, replaced)
            for name in set(self.arms) & u.MEMBERS.keys():
                candidate = self.rows[lane, q, name][0]
                candidate["early"] = (CLOSE in self.peers[name][0] and
                                      candidate["reasoning"] < self.rows[lane, q, "Original"][0]["reasoning"])
            self.peers.clear()
        return metrics["loop"]

    def done(self, job):
        return job["index"] < len(self.rows)

    def publish(self, state, current=None):
        if state == "complete":
            check(len(self.rows) == len(self.jobs) and not self.peers, "Incomplete study")
            runner.bind(self.folder / "trials.json", submission(self.manifest, self.protocol, self.review, self.rows))
        runner.save(self.folder / "live.json", dict(digest=self.protocol, session=self.session, state=state,
                    completed=len(self.rows), current=current or self.interrupted, chain=self.chain,
                    updated=round(time.time() * 1000)))

    def trial(self, job, lock):
        def check_release():
            check(u.identity() == self.manifest["design"]["implementation"] and
                  runner.identity(u.c.first.PARENT) == self.manifest["claims"][0]["environment"], "Release drift")

        check_release()
        if reason := self.guard(True):
            return reason
        index, arm = job["index"], job["variant"]
        path = self.folder / str(index)
        check(index == len(self.rows) and not path.exists(), "Unsafe retry")
        path.mkdir(mode=0o700)
        tag = "qw-clock-" + secrets.token_hex(8)
        current = dict(index=index, tag=tag)
        self.interrupted = None
        self.publish("running", current)

        def capture(turns):
            runner.save(path / "reasoning.json", dict(digest=self.protocol, protocol=self.protocol,
                                                     tag=tag, index=index, turns=turns))

        def generate(proc):
            def decode(ids, left, progress):
                check(left == job["cap"] and len(ids) + left <= self.plan["context"], "Budget drift")
                return u.metal.exchange(proc, ids, left, job["seed"], progress)

            check(proc.stdout.readline() == "READY\n", "Metal unavailable")
            item = dict(self.bank[job["id"]], cap=job["cap"])
            metrics = bench_baseline.run((self.tok, decode), item, self.plan, capture, lambda *a, **k: None)
            replaced = int(proc.stdout.readline())
            check(proc.wait(timeout=8) == 0, "Clock decoder failed")
            return dict(replaced=replaced, **metrics)

        source = "Original" if job["clock"] >= 0 else arm
        start = time.monotonic()
        limit = runner.MAX_SECONDS[job["suite"].replace("redux-", "gpqa-")]
        with u.ud_round.model(self.folder, source, self.weights[source]) as gguf, \
                process(path, [u.BRIDGE, gguf, str(job["clock"])], lock) as proc, \
                ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(generate, proc)
            try:
                while not future.done():
                    reason = self.guard(True)
                    elapsed = time.monotonic() - start
                    if elapsed > limit:
                        reason = "watchdog"
                    if reason:
                        self.interrupted = current
                        runner.save(path / "interruption.json", dict(reason=reason, job=job, elapsed=elapsed))
                        return reason
                    self.publish("running", current)
                    try:
                        future.result(timeout=min(3, max(0, self.deadline - time.time())))
                    except TimeoutError:
                        pass
                metrics = future.result()
            finally:
                runner.stop(proc)
        wall = time.monotonic() - start
        check_release()
        result = dict(job=job, protocol=self.protocol, tag=tag, wall=wall, **metrics)
        result["seal"] = stamp(result)
        runner.validate_result(result, job, self.protocol)
        runner.save(path / "result.json", result)
        loop = self.audit(job)
        self.publish("running")
        return "loop" if loop else None
