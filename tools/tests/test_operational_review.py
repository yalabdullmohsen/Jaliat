import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from operational_review import scan


def fixture(**data):
    return {'mode': 'synthetic-v1', 'activities': [], 'reports': [], 'requests': [], **data}


class TestOperationalReview(unittest.TestCase):
    def test_interval_overlap_but_not_adjacent_or_excluded(self):
        def record(s, t, included=True):
            return {'venue': 'demo-hall', 'start': f'2026-12-20T{s}:00:00+03:00',
                    'end': f'2026-12-20T{t}:00:00+03:00', 'reviewable': included}
        r = scan(fixture(activities=[record('09', '11'), record('10', '11'),
                                     record('11', '12'), record('09', '12', False)]))
        self.assertEqual(r['review_candidates']['same_venue_overlap_pairs'], 1)

    def test_repeat_is_candidate_and_missing_reference_differs_from_unknown(self):
        r = scan(fixture(reports=[{'assignment': 'demo-a', 'occurrence': 'demo-slot'}] * 2,
                         requests=[{'has_reference': False, 'has_subject': True}, {'has_subject': True}]))
        self.assertEqual(r['review_candidates']['repeated_assignment_occurrence_groups'], 1)
        self.assertEqual(r['observed_fixture_gaps'], {'request_reference_absent': 1, 'request_reference_unknown': 1})
        self.assertNotIn('demo-a', str(r))

    def test_scope_and_naive_times_are_not_conflicts(self):
        r = scan(fixture(activities=[{}, {'reviewable': True, 'start': '2026-12-20T10:00:00',
                                         'end': '2026-12-20T11:00:00'}]))
        self.assertEqual(r['observed_fixture_gaps'],
                         {'activity_invalid_or_missing_interval': 1, 'activity_review_scope_unknown': 1})
        self.assertEqual(r['review_candidates']['same_venue_overlap_pairs'], 0)

    def test_reject_unapproved_fields_and_identifiers(self):
        with self.assertRaises(ValueError):
            scan(fixture(reports=[{'name': 'fixture'}]))
        with self.assertRaises(ValueError):
            scan(fixture(reports=[{'assignment': 'unscoped'}]))

    def test_reject_malformed_rows_without_crashing(self):
        for key in ('activities', 'reports', 'requests'):
            for row in (None, [], 'bad', 42):
                with self.subTest(key=key, row=repr(row)), self.assertRaises(ValueError):
                    scan(fixture(**{key: [row]}))

    def test_request_flags_must_not_be_strings_or_numbers(self):
        for bad in ('false', 0, 1, [], {}):
            with self.subTest(bad=repr(bad)), self.assertRaises(ValueError):
                scan(fixture(requests=[{'has_reference': bad}]))

    def test_empty_and_unknown_flags_remain_distinct(self):
        result = scan(fixture(requests=[{'has_reference': None, 'has_subject': False}]))
        self.assertEqual(result['observed_fixture_gaps'], {
            'request_reference_unknown': 1, 'request_subject_absent': 1})


if __name__ == '__main__':
    unittest.main()
