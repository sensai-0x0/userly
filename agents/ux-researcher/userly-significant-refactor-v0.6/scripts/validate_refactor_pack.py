"""Validate this overlay's references only, never application or research readiness."""
import json
from pathlib import Path
from graphlib import TopologicalSorter
R=Path(__file__).resolve().parents[1]
read=lambda p: json.loads((R/p).read_text())
tasks=read('refactor/tasks.json')['tasks']; cases=read('refactor/evals/catalog.json')['cases']
source=read('refactor/source-baseline.json')['sources'][0]
old=set(source['spec_ids']); oldeval=set(source['eval_ids'])
ids={t['id'] for t in tasks}; eids={e['id'] for e in cases}
assert len(ids)==len(tasks) and len(eids)==len(cases)
assert not ids&old and not eids&oldeval
for t in tasks:
    assert set(t['related_spec_ids'])<=old, t['id']
    assert set(t['eval_ids'])<=eids
    assert all(d['id'] in ids and d['type'] in ('hard','contract','mock','integration','approval') for d in t['dependencies'])
    assert set(t['eval_ids'])=={c['id'] for c in cases if t['id'] in c['spec_ids']}
list(TopologicalSorter({t['id']:{d['id'] for d in t['dependencies']} for t in tasks}).static_order())
for c in cases:
    assert set(c['spec_ids'])<=ids and set(c['related_spec_ids'])<=old and set(c['baseline_eval_ids'])<=oldeval,c['id']
    assert (R/c['path']).is_file() and c['id'] in (R/c['path']).read_text()
state=read('refactor/contracts/document-state.json'); states=state['states']
assert set(states)=={'INACTIVE','ACTIVE','FINISHED','ERROR'}
assert len({(x['from'],x['event']) for x in state['transitions']})==len(state['transitions'])
assert all(x['from'] in states and x['reason'] in states[x['to']] for x in state['transitions'])
assert {p['id'] for p in read('refactor/contracts/behaviour-profiles.json')['profiles']}=={'ideation','discovery','pmf','poc','usability','deployment'}
for p in (R/'.claude/skills').glob('*/SKILL.md'): assert (p.parent/'RULES.md').is_file()
for p in (R/'.claude/agents').glob('*.md'):
    if not p.name.endswith('.rules.md'): assert p.with_name(p.stem+'.rules.md').is_file()
for p in (R/'.claude/hooks').glob('*.py'): assert p.is_file()
print(f'PASS: {len(tasks)} proposed tasks, {len(cases)} evaluation contracts, valid source IDs, acyclic task graph, state/profile structure and sidecars. Specification only.')
