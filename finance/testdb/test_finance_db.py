import sqlite3
import unittest
from pathlib import Path

SCHEMA = (Path(__file__).parent/'schema.sql').read_text()

class FinancialTestDb(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.db.executescript(SCHEMA)
        self.db.execute("INSERT INTO approved_rewards(id,department,sermon_id,month,amount_kwd) VALUES (1,'com_m','synthetic-sermon','2099-01',20)")
    def tearDown(self): self.db.close()
    def test_duplicate_sermon_rejected(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO approved_rewards(department,sermon_id,month,amount_kwd) VALUES ('com_m','synthetic-sermon','2099-01',20)")
    def test_original_immutable(self):
        for sql in ("UPDATE approved_rewards SET amount_kwd=40 WHERE id=1", "DELETE FROM approved_rewards WHERE id=1"):
            with self.assertRaises(sqlite3.IntegrityError):self.db.execute(sql)
    def test_adjustment_keeps_original_and_audit(self):
        self.db.execute("INSERT INTO reward_adjustment_audit(approved_reward_id,previous_amount,corrected_amount,reason,actor_id) VALUES (1,20,40,'تصحيح موثق','test-actor')")
        self.assertEqual(self.db.execute('SELECT amount_kwd FROM approved_rewards WHERE id=1').fetchone()[0],20)
        self.assertEqual(self.db.execute('SELECT corrected_amount FROM reward_adjustment_audit').fetchone()[0],40)
        with self.assertRaises(sqlite3.IntegrityError):self.db.execute('DELETE FROM reward_adjustment_audit')
    def test_bad_adjustment_rejected(self):
        for reason in ('', 'bad'):
            with self.assertRaises(sqlite3.IntegrityError):self.db.execute('INSERT INTO reward_adjustment_audit(approved_reward_id,previous_amount,corrected_amount,reason,actor_id) VALUES (1,20,40,?,?)',(reason,'test'))
    def test_delegation_scope_and_dates(self):
        self.db.execute("INSERT INTO delegations(department,delegate_id,granted_by,action,starts_on,ends_on) VALUES ('com_m','test-user','test-head','reward_approve','2099-01-01','2099-01-31')")
        for department, action in [('other','reward_approve'),('com_m','iban_edit')]:
            with self.assertRaises(sqlite3.IntegrityError):self.db.execute('INSERT INTO delegations(department,delegate_id,granted_by,action,starts_on,ends_on) VALUES (?,?,?,?,?,?)',(department,'x','h',action,'2099-01-01','2099-01-31'))
        with self.assertRaises(sqlite3.IntegrityError):self.db.execute("INSERT INTO delegations(department,delegate_id,granted_by,action,starts_on,ends_on) VALUES ('com_m','x','h','reward_approve','2099-02-01','2099-01-01')")

if __name__=='__main__':unittest.main()
