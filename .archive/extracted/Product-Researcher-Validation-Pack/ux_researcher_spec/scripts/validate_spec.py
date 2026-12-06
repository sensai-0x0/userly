from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
data = json.loads((root / "spec/manifest.json").read_text())
items = data["entries"]
by_id = {e["id"]: e for e in items}
assert len(items) == len(by_id), "Duplicate IDs"
assert len({e["path"] for e in items}) == len(items), "Duplicate paths"
for e in items:
    p = root / e["path"]
    assert p.is_file(), f"Missing file: {p}"
    assert e["description"].strip(), e["id"]
    assert all(d in by_id for d in e["depends_on"]), e["id"]
    if e["kind"] == "implementation":
        assert e["acceptance"] and e["target_path"], e["id"]
    if e["delivery_scope"] == "poc":
        assert all(by_id[d]["delivery_scope"] not in {"optional", "post-poc", "deferred"} for d in e["depends_on"]), e["id"]
    if e["kind"] in {"agent", "command", "skill"}:
        rules = [by_id[d] for d in e["depends_on"] if by_id[d]["kind"] == "rules"]
        assert len(rules) == 1 and (root / rules[0]["path"]).parent == p.parent, e["id"]
        assert rules[0]["path"] in p.read_text() or (e["kind"] == "skill" and "RULES.md" in p.read_text()), e["id"]
visiting, done = set(), set()
def visit(key):
    assert key not in visiting, f"Dependency cycle at {key}"
    if key in done: return
    visiting.add(key)
    for dep in by_id[key]["depends_on"]: visit(dep)
    visiting.remove(key)
    done.add(key)
for key in by_id: visit(key)
graph = json.loads((root / "spec/dependency-graph.json").read_text())
assert {n["id"] for n in graph["nodes"]} == set(by_id)
assert {(e["from"], e["to"]) for e in graph["edges"]} == {(d, e["id"]) for e in items for d in e["depends_on"]}
assert all(k in by_id for k in ("PHASE1", "PHASE2", "PHASE3", "PHASE4", "PHASE5", "TEST_POC", "PROMOTE"))
print(f"PASS: {len(items)} manifest entries; {len(graph['edges'])} dependency links; no cycles, missing paths, optional POC prerequisites or missing rule sidecars.")
print("Specification validation only; application runtime is not implemented or tested.")
