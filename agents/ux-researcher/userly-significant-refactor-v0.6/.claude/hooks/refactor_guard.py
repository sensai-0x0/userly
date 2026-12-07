#!/usr/bin/env python3
"""Scoped Claude Code direct-edit guard. No shell parsing or authority grants."""
import json
import sys
from pathlib import Path

TOOLS = {'Write', 'Edit', 'MultiEdit', 'NotebookEdit'}
PROTECTED_FILES = {'AGENTS.md', 'CLAUDE.md', 'SUPERVISOR.md', '.claude/settings.json', '.claude/settings.local.json', 'evals/catalog.json', 'plans/REFACTOR-MASTER.md', 'harness/refactor-hook-settings.example.json'}
PROTECTED_DIRS = {'.git', '.archive', 'plugin', 'sensai-ux', '.claude/hooks', '.agents/rules', 'evals/cases', 'evals/fixtures', 'refactor/contracts', 'refactor/evals'}
MAX_JSON = 2_000_000


def protected(relative):
    name = relative.name.lower()
    p = relative.as_posix()
    if name == '.env' or (name.startswith('.env.') and name != '.env.example') or name.endswith(('.pem', '.key', '.p12', '.pfx')):
        return True
    return p in PROTECTED_FILES or any(p == d or p.startswith(d + '/') for d in PROTECTED_DIRS)


def check(event, root, mode):
    if not isinstance(event, dict) or event.get('hook_event_name') != mode:
        return 'RF_INVALID_HOOK_EVENT'
    tool = event.get('tool_name')
    if not isinstance(tool, str):
        return 'RF_INVALID_TOOL'
    if tool not in TOOLS:
        return None
    data = event.get('tool_input')
    if not isinstance(data, dict):
        return 'RF_INVALID_TOOL_INPUT'
    path = data.get('notebook_path' if tool == 'NotebookEdit' else 'file_path')
    if not isinstance(path, str) or not path.strip() or '\x00' in path:
        return 'RF_INVALID_PATH'
    cwd = event.get('cwd')
    if not isinstance(cwd, str) or not Path(cwd).is_absolute():
        return 'RF_INVALID_CWD'
    try:
        root = root.resolve(strict=True)
        base = Path(cwd).resolve(strict=True)
        base.relative_to(root)
        target = Path(path)
        if not target.is_absolute():
            target = base / target
        # Reject traversal even if resolution would land inside root; check lexical and resolved paths.
        if '..' in target.parts:
            return 'RF_PATH_TRAVERSAL'
        lexical = target.relative_to(root)
        resolved = target.resolve(strict=False)
        relative = resolved.relative_to(root)
    except (ValueError, OSError, RuntimeError):
        return 'RF_OUTSIDE_WORKSPACE'
    if mode == 'PreToolUse':
        if protected(lexical) or protected(relative):
            return 'RF_PROTECTED_PATH'
        # No symlink writes through the direct tool guard, including internal aliases.
        if target != resolved:
            return 'RF_SYMLINK_PATH'
        return None
    if resolved.suffix.lower() == '.json' and resolved.is_file():
        try:
            if resolved.stat().st_size <= MAX_JSON:
                with resolved.open(encoding='utf-8') as f:
                    json.load(f)
        except (ValueError, OSError, UnicodeError):
            return 'RF_INVALID_JSON_REVIEW_EDIT'
    return None


def main():
    mode = sys.argv[1] if len(sys.argv) == 2 else ''
    if mode not in {'PreToolUse', 'PostToolUse'}:
        print('RF_INVALID_MODE', file=sys.stderr)
        return 2
    try:
        event = json.load(sys.stdin)
        reason = check(event, Path(__file__).resolve().parents[2], mode)
    except Exception:
        reason = 'RF_HOOK_CHECK_FAILED'
    if reason:
        print(reason + ': review scoped edit and maintainer policy; do not bypass guard.', file=sys.stderr)
        return 2
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
