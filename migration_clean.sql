ALTER TABLE call_scripts ADD COLUMN IF NOT EXISTS next_step_id INTEGER REFERENCES call_scripts(id) ON DELETE SET NULL;

UPDATE call_scripts cs1 SET next_step_id = (SELECT id FROM call_scripts WHERE step_number = cs1.step_number + 1) WHERE step_number < 7;
UPDATE call_scripts SET next_step_id = NULL WHERE step_number = 7;

DELETE FROM step_options WHERE option_label IN ('Continue to next step', 'Continue');
