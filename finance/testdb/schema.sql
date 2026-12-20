-- Isolated SQLite behavioral test model only. NOT a Supabase/PostgreSQL migration.
PRAGMA foreign_keys=ON;
CREATE TABLE delegations (
 id INTEGER PRIMARY KEY, department TEXT NOT NULL CHECK(department='com_m'),
 delegate_id TEXT NOT NULL, granted_by TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('reward_approve','reward_adjust')),
 starts_on TEXT NOT NULL, ends_on TEXT NOT NULL,
 revoked_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(starts_on <= ends_on)
);
CREATE TABLE approved_rewards (
 id INTEGER PRIMARY KEY, department TEXT NOT NULL CHECK(department='com_m'),
 sermon_id TEXT NOT NULL, month TEXT NOT NULL, amount_kwd INTEGER NOT NULL CHECK(amount_kwd >= 0),
 locked INTEGER NOT NULL DEFAULT 1 CHECK(locked=1),
 UNIQUE(department,sermon_id)
);
CREATE TABLE reward_adjustment_audit (
 id INTEGER PRIMARY KEY, approved_reward_id INTEGER NOT NULL REFERENCES approved_rewards(id),
 previous_amount INTEGER NOT NULL, corrected_amount INTEGER NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason))>=5), actor_id TEXT NOT NULL,
 action_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(previous_amount <> corrected_amount)
);
CREATE TRIGGER approved_rewards_no_update BEFORE UPDATE ON approved_rewards BEGIN SELECT RAISE(ABORT,'immutable approved reward'); END;
CREATE TRIGGER approved_rewards_no_delete BEFORE DELETE ON approved_rewards BEGIN SELECT RAISE(ABORT,'immutable approved reward'); END;
CREATE TRIGGER adjustments_no_update BEFORE UPDATE ON reward_adjustment_audit BEGIN SELECT RAISE(ABORT,'immutable audit'); END;
CREATE TRIGGER adjustments_no_delete BEFORE DELETE ON reward_adjustment_audit BEGIN SELECT RAISE(ABORT,'immutable audit'); END;
