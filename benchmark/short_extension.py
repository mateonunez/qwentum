"""Insert an isolated, resumable GPQA Short block at the saved H9 boundary."""

import argparse
import os
import sys

import unified as main
from resource_budget import LIMITS, budget
from short_candidates import candidates

PLAN = main.LIB / 'short-extension-v1.json'
REPORT = main.REPORT.with_name('dimension-short-extension-v1.json')
NAME = 'short-extension-v1'


def verify_parent(plan, parent, frozen):
    main.check_state(plan, parent)
    assert parent['plan'] == frozen['plan'] == main.stamp(plan)
    assert parent['weights'] == main.stamp(frozen['configs'])
    assert parent['profile'] == frozen['profile'] == LIMITS
    assert parent['status'] == 'interrupted' and parent['stage'] == 'score'
    assert parent['error'] == 'KeyboardInterrupt'
    short, *later = parent['panels']
    split = plan['arms'].index('H9') + 1
    assert short['name'] == 'short' and short['budget'] == 1024 and short['n'] == 11
    assert all(all(a['rows']) for a in short['arms'][:split])
    assert not any(any(a['rows']) for a in short['arms'][split:])
    assert not any(any(a['rows']) for p in later for a in p['arms'])


def prepare():
    plan, inputs = main.design()
    assert plan == main.load(main.PLAN)
    parent = main.load(main.REPORT)
    frozen = main.load(main.FREEZE)
    verify_parent(plan, parent, frozen)
    variants, audit = candidates(plan, frozen)
    lane = plan['lanes'][0]
    configs = [v[0] for v in variants]
    spec = dict(version=1, parent=parent['plan'], weights=parent['weights'], profile=LIMITS,
                checkpoint=main.stamp(parent), lane=lane['name'], ids=lane['ids'], budget=lane['budget'],
                prompts=lane['prompts'], targets=lane['targets'], configs=configs, audit=audit,
                criteria=plan['criteria'], generations=len(configs) * len(lane['ids']))
    main.ultima.freeze(PLAN, spec)
    names = [c['name'] for c in configs]
    protocol = dict(arms=names, lanes=[dict(lane, name=NAME)])
    state = main.initial(protocol)
    state.update(parent=spec['parent'], weights=spec['weights'], profile=LIMITS,
                 extension=main.stamp(spec), stage='score')
    if REPORT.exists():
        state = main.load(REPORT)
        assert state['extension'] == main.stamp(spec)
        assert state['profile'] == LIMITS and state['parent'] == spec['parent'] and state['weights'] == spec['weights']
        main.check_state(protocol, state)
    else:
        main.save(REPORT, state)
    return spec, state, inputs[0], variants, parent['panels'][0], frozen['configs']


def run(spec, state, inputs, variants, reference, configs):
    panel = state['panels'][0]

    def publish(*_, **updates):
        state.update(updates, updated=main.now(), resources=budget.snapshot())
        main.save(REPORT, state)

    def verify(j):
        # The H23 layer pair must match H8. All other non-closing logits must match Original.
        arm = panel['arms'][j]
        match = 'H8' if arm['name'] == 'H23' else 'Original'
        i = next(i for i, a in enumerate(reference['arms']) if a['name'] == match)
        main.validate(dict(arms=[reference['arms'][i], arm], budget=panel['budget']),
                      inputs[1], [configs[i], variants[j][0]])
        assert all(r['others'] == s['others'] for r, s in zip(
            reference['arms'][i]['rows'], arm['rows'], strict=True))

    budget.observer = publish
    try:
        state.pop('error', None)
        publish(status='running')
        for j, variant in enumerate(variants):
            # The callback makes the shared measurement loop publish to the extension only.
            main.measure(state, panel, inputs, j, variant, None, calibration=publish)
            verify(j)
        assert main.stamp(main.load(main.REPORT)) == spec['checkpoint']
        assert main.digest(main.read_row(main.GGUF, main.CLOSE)) == configs[0]['row']
        panel.update(status='complete', item=None, active=None, generated=0)
        publish(status='complete', stage='complete')
    except BaseException as exc:
        panel.update(status='interrupted')
        publish(status='interrupted', error=type(exc).__name__)
        raise
    finally:
        budget.observer = None


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', action='store_true')
    parser.add_argument('--resume-parent', action='store_true')
    args = parser.parse_args()
    if args.resume_parent and not args.run:
        parser.error('--resume-parent requires --run')
    if not __debug__:
        raise RuntimeError('Assertions must be enabled')
    with main.guard():
        job = prepare()
        print('GPQA Short extension', job[0]['generations'], job[1]['status'], job[1]['extension'], flush=True)
        if args.run:
            run(*job)
    if args.resume_parent:
        print('GPQA Short extension complete. Resuming the primary run.', flush=True)
        os.execv(sys.executable, [sys.executable, '-u', 'benchmark/unified.py', '--run'])
