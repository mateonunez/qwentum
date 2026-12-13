"""Validate the frozen tasks as data. This entry point has no agent, model, build or job runner."""

import json
import os
import subprocess
import tempfile
import tomllib
from pathlib import Path

import transfer as source
from transfer import check, sha, stamp
from transfer_pilot import PILOT, prepare
from transfer_sandbox import CACHE

TOOLS = {"terminal": ("harbor", "harbor", "0.25.0"), "deepswe": ("datacurve-pier", "pier", "0.3.1")}
OPENHANDS = ("ghcr.io/all-hands-ai/openhands:0.56", "ghcr.io/all-hands-ai/runtime:0.56-nikolaik")

# Use the actual installed framework parsers in isolated mode. Do not source shell scripts
# or execute collection hooks, tests or task-provided code on the host.
PARSE = """
import importlib, importlib.metadata, json, sys
from pathlib import Path
dist, package, version, root = sys.argv[1:]
if importlib.metadata.version(dist) != version:
    raise ValueError('Framework version drift')
Task = importlib.import_module(package + '.models.task.task').Task
names = []
for path in sorted(Path(root).iterdir()):
    task = Task(path)
    if not task.instruction.strip() or task.config.verifier.environment_mode.value != 'separate':
        raise ValueError('Missing instructions or verifier isolation')
    names.append(path.name)
print(json.dumps(names))
"""


def stage(folder, key, blob):
    check(not Path(key).is_absolute() and '..' not in Path(key).parts, 'Bad task path')
    path = folder / key
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('xb') as f:
        f.write(blob)


def banks():
    for name in ('deepswe.zip', 'nl2repo.zip'):
        url, digest = source.FILES[name]
        source.read(source.CACHE / name, url, False, digest)
    return {
        'terminal': source.terminal(False),
        'deepswe': source.archive('deepswe.zip', source.DEEP, 'tasks'),
        'nl2repo': source.archive('nl2repo.zip', source.NL, 'test_files'),
    }


def validate(plan, catalog, registry, folder):
    images = {}
    reports = {}
    for group, bank in banks().items():
        spec = plan['suites'][group]
        hashes = {task['id']: {k: sha(v) for k, v in bank[task['id']].items()}
                  for task in catalog['panels'][group]['tasks']}
        check(stamp(hashes) == spec['sourceDigest'], group + ' task files changed')
        image_refs = []
        for name in spec['ids']:
            files = bank[name]
            descriptor = folder / 'private' / group / name
            public = folder / 'input' / group / name
            for key, blob in files.items():
                check('solution' not in Path(key).parts, 'Unexpected reference solution')
                stage(descriptor, key, blob)
            prompt = 'start.md' if group == 'nl2repo' else 'instruction.md'
            stage(public, prompt, files[prompt])
            if group == 'nl2repo':
                for key in ('test_commands.json', 'test_files.json'):
                    check(bool(json.loads(files[key])), 'Missing verifier metadata')
                image_refs.append('ghcr.io/multimodal-art-projection/nl2repobench/' + name.lower() + ':1.0')
            else:
                meta = tomllib.loads(files['task.toml'].decode())
                check(meta['verifier']['environment_mode'] == 'separate', 'Shared verifier')
                check(files['tests/test.sh'] and files['environment/Dockerfile'], 'Incomplete task')
                if group == 'deepswe':
                    check(meta['artifacts'] == ['/logs/artifacts/model.patch'] and meta['verifier']['collect'],
                          'Missing patch collection')
                    image_refs.append(meta['environment']['docker_image'])
                else:
                    check(meta['artifacts'] and files['tests/Dockerfile'], 'Missing proof verifier')
            check(list(public.iterdir()) == [public / prompt], 'Unexpected input file')
        if group in TOOLS:
            dist, module, version = TOOLS[group]
            tool = CACHE / dist / 'bin/python'
            call = [str(tool), '-I', '-B', '-c', PARSE, dist, module, version, str(folder / 'private' / group)]
            with tempfile.TemporaryDirectory(dir=CACHE) as home:
                result = subprocess.run(call, cwd=home, stdout=subprocess.PIPE, text=True, timeout=45,
                                        check=True, env={'HOME': home, 'PATH': '/usr/bin:/bin',
                                                        'LITELLM_LOCAL_MODEL_COST_MAP': 'True'})
            check(json.loads(result.stdout) == sorted(spec['ids']), 'Wrong parser input set')
        else:
            image_refs.extend(OPENHANDS)
        for ref in image_refs:
            record = registry[ref]
            check('linux/amd64' in record['platforms'] and len(bytes.fromhex(record['sha256'])) == 32, ref)
            images[ref] = record['sha256']
        reports[group] = {'descriptors': len(spec['ids']), 'imageManifests': len(image_refs)}
    return {'suites': reports, 'images': images, 'plan': stamp(plan), 'state': 'preflight-only'}


def main():
    os.umask(0o077)
    plan = prepare()
    check(json.loads(PILOT.read_bytes()) == plan, 'Pilot changed')
    registry = json.loads((CACHE / 'registry-cache.json').read_bytes())
    catalog = json.loads(source.PLAN.read_bytes())
    with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
        folder = Path(tmp)
        report = validate(plan, catalog, registry, folder)
        receipt = json.loads(PILOT.with_name("transfer-environment-v1.json").read_bytes())
        check(receipt["preflight"] == report, "Changed pilot inputs or image manifests")
        check(receipt["isolation"] == json.loads((CACHE / 'vm.log').read_bytes()), "Sandbox check drift")
        location = CACHE / ('materials-' + report['plan'][:16])
        if not location.exists():
            folder.rename(location)
        else:
            def inventory(root):
                return {str(p.relative_to(root)): sha(p.read_bytes()) for p in root.rglob('*') if p.is_file()}
            check(inventory(location) == inventory(folder), 'Staged material drift')
    target = CACHE / 'preflight.json'
    if target.exists():
        check(report == json.loads(target.read_bytes()), 'Preflight changed')
    else:
        source.put(target, report)
    print(json.dumps(report['suites']))
    print('Parsed private descriptors only. No official job, model, image build or verifier ran.')


if __name__ == '__main__':
    main()
