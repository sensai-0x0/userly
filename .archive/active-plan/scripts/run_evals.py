"""Discover cases and execute selected offline checks without granting research approval."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PHASES = ('G00','G01','G02','G03','G04','G05','AGENT','WORKSPACE')
WORKSPACE_TEST = 'tests/browser/workspace.spec.ts'
AUTOMATED = {'pytest', 'playwright'}


def load_catalog(root=ROOT):
    cases = json.loads((root/'evals/catalog.json').read_text())['cases']
    spec_ids = {e['id'] for e in json.loads((root/'spec/manifest.json').read_text())['entries']}
    seen = set()
    nodes = set()
    for c in cases:
        eid, phase = c['id'], c['phase']
        if phase not in PHASES or not re.fullmatch(r'EV-'+phase+r'-\d{2}', eid) or eid in seen:
            raise ValueError('invalid or duplicate eval ID: '+eid)
        seen.add(eid)
        path = f'evals/cases/{phase.lower()}/{eid}.md'
        if c['path'] != path or not set(c['spec_ids']) <= spec_ids:
            raise ValueError('bad case reference: '+eid)
        front = (root/path).read_text().split('---\n',2)
        if len(front)!=3 or front[0]:
            raise ValueError('missing front matter: '+eid)
        meta = {k:json.loads(v) for k,v in (line.split(': ',1) for line in front[1].splitlines())}
        if meta != {k:v for k,v in c.items() if k!='path'}:
            raise ValueError('catalog/front matter mismatch: '+eid)
        if c['grader'] in AUTOMATED:
            if phase == 'WORKSPACE':
                if c['grader'] != 'playwright':
                    raise ValueError('invalid workspace grader: '+eid)
                node = f'{WORKSPACE_TEST}::test_workspace_{eid[-2:]}'
            else:
                if c['grader'] != 'pytest':
                    raise ValueError('invalid research grader: '+eid)
                node = f'tests/evals/test_{phase.lower()}.py::test_{phase.lower()}_{eid[-2:]}'
            if c['test_nodeid']!=node or node in nodes:
                raise ValueError('bad test ID: '+eid)
            nodes.add(node)
        elif c['grader'] not in ('human','harness') or c['test_nodeid'] is not None:
            raise ValueError('invalid grader: '+eid)
        if c.get('fixture_path') and not (root/c['fixture_path']).is_file():
            raise ValueError('missing fixture: '+eid)
        if not c['description'] or not c['discover_when'] or not c['expected']:
            raise ValueError('incomplete discovery metadata: '+eid)
        scope = {'G05': 'post-poc', 'AGENT': 'optional', 'WORKSPACE': 'workspace'}.get(phase, 'poc')
        if c['delivery_scope'] != scope:
            raise ValueError('wrong delivery scope: '+eid)
    paths={str(p.relative_to(root)) for p in (root/'evals/cases').glob('*/*.md')}
    if paths != {c['path'] for c in cases}:
        raise ValueError('unindexed case')
    return cases


def classify_junit(path, returncode, nodeid):
    """Require actual successful execution of the specified test, not exit code alone."""
    if returncode == 5:
        return 'NOT_IMPLEMENTED'
    if returncode != 0:
        return 'FAIL' if returncode == 1 else 'ERROR'
    try:
        tests = ET.parse(path).getroot().findall('.//testcase')
    except (OSError, ET.ParseError):
        return 'ERROR'
    if not tests:
        return 'ERROR'
    expected = nodeid.split('::')[-1]
    expected_class = nodeid.split('::')[0].removesuffix('.py').replace('/','.')
    if any(t.attrib.get('name','').split('[')[0]!=expected or t.attrib.get('classname','')!=expected_class for t in tests):
        return 'ERROR'
    if any(t.find('failure') is not None or t.find('error') is not None for t in tests):
        return 'FAIL'
    if any(t.find('skipped') is not None for t in tests):
        return 'NOT_RUN'
    return 'PASS'


def _playwright_specs(suites):
    for suite in suites:
        yield from suite.get('specs', [])
        yield from _playwright_specs(suite.get('suites', []))


def classify_playwright(output, returncode, test_name):
    """A pass requires the exact selected test to execute and pass on its only attempt."""
    try:
        report = json.loads(output)
        specs = list(_playwright_specs(report['suites']))
        if report['errors'] or len(specs) != 1:
            return 'ERROR'
        spec = specs[0]
        if spec['title'] != test_name or spec['file'] not in (WORKSPACE_TEST, Path(WORKSPACE_TEST).name):
            return 'ERROR'
        test, = spec['tests']
        if test['expectedStatus'] == 'skipped':
            return 'NOT_RUN'
        if test['expectedStatus'] != 'passed':
            return 'ERROR'
        attempt, = test['results']
        status = attempt['status']
    except (KeyError, TypeError, AttributeError, ValueError):
        return 'ERROR'
    if status == 'passed' and returncode == 0:
        return 'PASS'
    return {'failed': 'FAIL', 'timedOut': 'TIMEOUT', 'skipped': 'NOT_RUN'}.get(status, 'ERROR')


def run_case(case, root=ROOT.parent.parent, timeout=120):
    if case['grader']=='human':
        return 'HOLD_REVIEW'
    if case['grader']=='harness':
        return 'NOT_RUN'
    node=case['test_nodeid']
    if not (root/node.split('::')[0]).is_file():
        return 'NOT_IMPLEMENTED'
    if case['grader'] == 'playwright':
        test_name = node.split('::')[-1]
        cli = root/'node_modules/@playwright/test/cli.js'
        if not cli.is_file():
            return 'ERROR'
        command = ['node', str(cli), 'test', WORKSPACE_TEST, '--grep', rf'\b{test_name}$', '--reporter=json']
        try:
            result = subprocess.run(command, cwd=root, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                    text=True, timeout=timeout, check=False)
        except subprocess.TimeoutExpired:
            return 'TIMEOUT'
        except OSError:
            return 'ERROR'
        return classify_playwright(result.stdout, result.returncode, test_name)
    with tempfile.TemporaryDirectory(prefix='ux-eval-') as tmp:
        report=Path(tmp)/'junit.xml'
        command=[sys.executable,'-m','pytest','-q','-o','xfail_strict=true','--junitxml',str(report),node]
        try:
            result=subprocess.run(command,cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=timeout,check=False)
        except subprocess.TimeoutExpired:
            return 'TIMEOUT'
        except OSError:
            return 'ERROR'
        return classify_junit(report,result.returncode,node)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    action=parser.add_mutually_exclusive_group(required=True)
    action.add_argument('--validate',action='store_true')
    action.add_argument('--list',action='store_true')
    action.add_argument('--run',action='store_true')
    parser.add_argument('--phase',choices=PHASES,action='append')
    parser.add_argument('--spec',action='append')
    parser.add_argument('--case',action='append')
    parser.add_argument('--timeout',type=int,default=120)
    args=parser.parse_args()
    cases=load_catalog()
    if args.validate:
        print(f'PASS: {len(cases)} eval contracts; front matter, spec references and test IDs verified. Not runtime results.')
        return 0
    if args.run and not (args.phase or args.spec or args.case):
        parser.error('--run requires explicit --phase, --spec or --case selection')
    if not 1<=args.timeout<=600:
        parser.error('timeout must be 1–600 seconds per test')
    selected=[c for c in cases if (not args.phase or c['phase'] in args.phase) and (not args.spec or set(args.spec)&set(c['spec_ids'])) and (not args.case or c['id'] in args.case)]
    if not selected:
        parser.error('selection matched no cases')
    if args.case and set(args.case)-{c['id'] for c in selected}:
        parser.error('one or more requested case IDs not selected')
    if args.list:
        for c in selected:
            print(f"{c['id']} | {c['grader']} | {c['title']} | {c['path']}")
        return 0
    results=[{'id':c['id'],'phase':c['phase'],'grader':c['grader'],'test_nodeid':c['test_nodeid'],'status':run_case(c,timeout=args.timeout)} for c in selected]
    automated=[r for r in results if r['grader'] in AUTOMATED]
    engineering='NO_TESTS_SELECTED' if not automated else 'PASS_SELECTED' if all(r['status']=='PASS' for r in automated) else 'NOT_PASS'
    print(json.dumps({'scope':'selected cases only','engineering':engineering,'research_readiness':'NOT_EVALUATED_BY_RUNNER','phase_promotion_authorised':False,'results':results},indent=2))
    return 0 if engineering=='PASS_SELECTED' else 1

if __name__=='__main__':
    sys.exit(main())
