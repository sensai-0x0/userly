from pathlib import Path
import json, re, tomllib
root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "spec/manifest.json").read_text())
entries = {e["id"]: e for e in manifest["entries"]}
assert (root / "AGENTS.md").stat().st_size < 16000
skills = sorted((root / ".agents/skills").glob("*/SKILL.md"))
assert len(skills) == 10
for skill in skills:
    text = skill.read_text()
    assert text.startswith("---\nname: " + skill.parent.name + "\ndescription:")
    assert "RULES.md" in text
    for path in re.findall(r"`(\.claude/[^`]+)`", (skill.parent / "RULES.md").read_text()):
        assert (root / path).is_file(), path
config = tomllib.loads((root / ".codex/config.toml.example").read_text())
assert config["sandbox_mode"] == "workspace-write" and config["sandbox_workspace_write"]["network_access"] is False
assert "model" not in config and "model_provider" not in config
hooks = json.loads((root / ".codex/hooks.json.example").read_text())["hooks"]
assert set(hooks) == {"PreToolUse", "PostToolUse"}
assert entries["CODEX_HOOK_ADAPTER"]["delivery_scope"] == "optional"
assert all(not any(d.startswith("CODEX_HOOK_") or d == "TEST_CODEX_HOOKS" for d in e["depends_on"]) for e in entries.values() if e["delivery_scope"] == "poc")
print(f"PASS: {len(skills)} Codex skills, rule references, example config and hook registrations; no Codex hook dependency in POC.")
print("Static specification checks only; native Codex discovery and hooks require installed-version smoke tests.")
