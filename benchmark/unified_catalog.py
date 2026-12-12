"""Build the test browser from the same frozen token sequences used for scoring."""

import csv
import io
import zipfile

from efficiency import EXT, TEMPLATE, tok
from unified import CACHE, LIB, PLAN, design, digest, load, save, stamp

CATALOG = LIB / "unified-catalog.json"
PRIVATE = CACHE / "unified-prompts.json"


def catalog(plan, inputs):
    with zipfile.ZipFile(CACHE / "gpqa.zip") as archive:
        data = archive.read("dataset/gpqa_extended.csv", pwd=b"deserted-untie-orchid")
    assert digest(data) == EXT
    fields = {
        row["Question"]: row["Subdomain"]
        for row in csv.DictReader(io.StringIO(data.decode("utf-8-sig")))
    }
    template = TEMPLATE.replace("set to off.", "set to high.").removesuffix("</think>")
    start, end = template.split("{}")
    public = {"plan": stamp(plan), "lanes": {}}
    private = {"plan": public["plan"], "prompts": {}}
    for lane, (prompts, _) in zip(plan["lanes"], inputs, strict=True):
        assert stamp(prompts) == lane["prompts"]
        items = []
        for number, tokens in zip(lane["ids"], prompts, strict=True):
            text = tok.decode(tokens, skip_special_tokens=False)
            body = text.removeprefix(start).removesuffix(end)
            assert tok.encode(template.format(body)).ids == tokens
            assert body.endswith("\nReply with the letter only.")
            item = {"id": number, "inputTokens": len(tokens)}
            if lane["name"] in ("short", "long"):
                question = body.rsplit("\nA) ", 1)[0]
                item["subject"] = fields[question]
                private["prompts"][f"E{number}"] = body
            else:
                item["prompt"] = body
            items.append(item)
        public["lanes"][lane["name"]] = items
    return public, private


if __name__ == "__main__":
    plan, inputs = design()
    assert plan == load(PLAN)
    public, private = catalog(plan, inputs)
    save(PRIVATE, private)
    save(CATALOG, public)
    for name, items in public["lanes"].items():
        print(name, len(items), "questions", sum(i["inputTokens"] for i in items), "input tokens")
