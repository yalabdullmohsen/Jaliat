#!/usr/bin/env python3
"""Read-only source inventory for ENJAZ. Never scans data exports or prints secrets."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODULES = ROOT / 'src' / 'modules'

def inventory():
    modules = sorted(MODULES.glob('add[0-9]*.js'), key=lambda p: int(re.search(r'add(\d+)', p.name).group(1)))
    scripts = sorted((ROOT / 'tools' / 'tests').glob('*.test.js'))
    migrations = sorted((ROOT / 'docs' / 'migrations').glob('*.sql'))
    return {
        'module_count': len(modules),
        'module_bytes': sum(p.stat().st_size for p in modules),
        'javascript_test_files': len(scripts),
        'sql_migration_files': len(migrations),
        'pending_migration_review': True,
        'live_database_verified': False,
        'browser_e2e_verified_here': False,
        'financial_ui_authenticated': False,
        'finance_preview_isolated': not (ROOT / 'tools/previews/staff-review.html').exists() and not (ROOT / 'finance/staff-review.html').exists(),
        'production_publish_authorized': False,
    }

if __name__ == '__main__':
    print(json.dumps(inventory(), ensure_ascii=False, indent=2))
