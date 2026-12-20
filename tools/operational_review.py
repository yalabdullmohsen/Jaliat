"""Read-only quality checks on explicitly synthetic records; never report identities."""
import heapq
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime

FIELDS = {
    'activities': {'venue', 'start', 'end', 'reviewable'},
    'reports': {'assignment', 'occurrence'},
    'requests': {'has_reference', 'has_subject'},
}
REF = re.compile(r'demo-[a-z0-9-]{1,40}')


def instant(value):
    if not isinstance(value, str) or 'T' not in value:
        raise ValueError
    stamp = datetime.fromisoformat(value.removesuffix('Z') + ('+00:00' if value.endswith('Z') else ''))
    if stamp.utcoffset() is None:
        raise ValueError
    return stamp


def scan(fixture):
    if (not isinstance(fixture, dict) or set(fixture) != set(FIELDS) | {'mode'}
            or fixture['mode'] != 'synthetic-v1' or any(not isinstance(fixture[k], list) for k in FIELDS)):
        raise ValueError('Invalid synthetic fixture')
    events, reports, gaps = defaultdict(list), Counter(), Counter()
    for key, fields in FIELDS.items():
        for row in fixture[key]:
            if not isinstance(row, dict) or set(row) - fields:
                raise ValueError('Unexpected fixture fields')
            for ident in set(row) & {'venue', 'assignment', 'occurrence'}:
                if not isinstance(row[ident], str) or not REF.fullmatch(row[ident]):
                    raise ValueError('Only opaque demo identifiers accepted')
            if key == 'requests':
                for flag in fields & row.keys():
                    if row[flag] is not None and not isinstance(row[flag], bool):
                        raise ValueError('Request flags must be boolean or null')
            if key == 'activities':
                if not isinstance(row.get('reviewable'), bool):
                    gaps['activity_review_scope_unknown'] += 1
                    continue
                if not row['reviewable']:
                    continue
                try:
                    start, end = instant(row.get('start')), instant(row.get('end'))
                    if start >= end:
                        raise ValueError
                except (ValueError, OverflowError):
                    gaps['activity_invalid_or_missing_interval'] += 1
                    continue
                if 'venue' not in row:
                    gaps['activity_venue_missing'] += 1
                    continue
                events[row['venue']].append((start, end))
            elif key == 'reports':
                if not fields <= row.keys():
                    gaps['report_missing_match_keys'] += 1
                    continue
                reports[row['assignment'], row['occurrence']] += 1
            else:
                for field in sorted(fields):
                    state = row.get(field)
                    if state is not True:
                        gaps['request_' + field[4:] + ('_absent' if state is False else '_unknown')] += 1
    pairs = 0
    for items in events.values():
        active = []
        for start, end in sorted(items):
            while active and active[0] <= start:
                heapq.heappop(active)
            pairs += len(active)
            heapq.heappush(active, end)
    return {
        'observed_fixture_gaps': dict(sorted(gaps.items())),
        'review_candidates': {
            'same_venue_overlap_pairs': pairs,
            'repeated_assignment_occurrence_groups': sum(n > 1 for n in reports.values()),
        },
        'records_checked': {k: len(fixture[k]) for k in sorted(FIELDS)},
    }


def main():
    try:
        print(json.dumps(scan(json.load(sys.stdin)), indent=2, sort_keys=True))
        return 0
    except (ValueError, TypeError, OSError, RecursionError):
        print('Invalid synthetic fixture', file=sys.stderr)
        return 2


if __name__ == '__main__':
    sys.exit(main())
