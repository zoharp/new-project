-- Migration: Add next_step_id to call_scripts and clean up dummy options

-- 1. Add next_step_id column to call_scripts
ALTER TABLE call_scripts
ADD COLUMN IF NOT EXISTS next_step_id INTEGER REFERENCES call_scripts(id) ON DELETE SET NULL;

-- 2. Set default linear progression (Step 1→2, 2→3, etc.)
UPDATE call_scripts SET next_step_id = 2 WHERE step_number = 1;
UPDATE call_scripts SET next_step_id = 3 WHERE step_number = 2;
UPDATE call_scripts SET next_step_id = 4 WHERE step_number = 3;
UPDATE call_scripts SET next_step_id = 5 WHERE step_number = 4;
UPDATE call_scripts SET next_step_id = 6 WHERE step_number = 5;
UPDATE call_scripts SET next_step_id = 7 WHERE step_number = 6;
UPDATE call_scripts SET next_step_id = NULL WHERE step_number = 7;  -- Last step

-- 3. Delete all dummy "Continue" options (keep only REAL branching)
-- Delete "Continue to next step" options from steps 1, 2, 3, 5, 6, 7
DELETE FROM step_options
WHERE option_label = 'Continue to next step'
   OR option_label = 'Continue';

-- Verify the result
SELECT 'Remaining options (should only be Step 4 Path A/B):' as info;
SELECT step_id, option_label, next_step_id FROM step_options ORDER BY step_id;

SELECT 'Step next_step_id (should be 1→2, 2→3, ... 7→NULL):' as info;
SELECT step_number, next_step_id FROM call_scripts ORDER BY step_number;
