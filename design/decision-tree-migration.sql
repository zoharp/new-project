-- Decision Tree Migration
-- Run this to add step_options table and migrate from Path A/B to decision options

-- Step 1: Create step_options table
CREATE TABLE IF NOT EXISTS step_options (
  id SERIAL PRIMARY KEY,
  step_id INTEGER NOT NULL REFERENCES call_scripts(id) ON DELETE CASCADE,
  option_label TEXT NOT NULL,
  option_content TEXT NOT NULL,
  next_step_id INTEGER REFERENCES call_scripts(id) ON DELETE SET NULL,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_step_options_step_id ON step_options(step_id);

-- Step 2: Migrate Step 4 Path A and Path B to options
-- First, get the path_a_content and path_b_content from call_scripts step 4
INSERT INTO step_options (step_id, option_label, option_content, next_step_id, display_order)
SELECT
  4 as step_id,
  'They named a specific system (e.g., TrackWise, Arena, MasterControl)' as option_label,
  path_a_content as option_content,
  5 as next_step_id,
  0 as display_order
FROM call_scripts
WHERE step_number = 4
LIMIT 1;

INSERT INTO step_options (step_id, option_label, option_content, next_step_id, display_order)
SELECT
  4 as step_id,
  'They use manual processes (paper, Excel, SharePoint)' as option_label,
  path_b_content as option_content,
  5 as next_step_id,
  1 as display_order
FROM call_scripts
WHERE step_number = 4
LIMIT 1;

-- Step 3: Create default single options for other steps (linear flow)
INSERT INTO step_options (step_id, option_label, option_content, next_step_id, display_order)
SELECT
  id as step_id,
  'Continue to next step' as option_label,
  script_text as option_content,
  CASE
    WHEN step_number = 1 THEN (SELECT id FROM call_scripts WHERE step_number = 2)
    WHEN step_number = 2 THEN (SELECT id FROM call_scripts WHERE step_number = 3)
    WHEN step_number = 3 THEN (SELECT id FROM call_scripts WHERE step_number = 4)
    WHEN step_number = 5 THEN (SELECT id FROM call_scripts WHERE step_number = 6)
    WHEN step_number = 6 THEN (SELECT id FROM call_scripts WHERE step_number = 7)
    WHEN step_number = 7 THEN NULL -- Last step
  END as next_step_id,
  0 as display_order
FROM call_scripts
WHERE step_number IN (1, 2, 3, 5, 6, 7);

-- Step 4: Verify migration
SELECT 'Step options created:' as status;
SELECT step_id, COUNT(*) as option_count FROM step_options GROUP BY step_id ORDER BY step_id;

-- Step 5: Optional - Drop path_a_content and path_b_content columns later
-- ALTER TABLE call_scripts DROP COLUMN path_a_content;
-- ALTER TABLE call_scripts DROP COLUMN path_b_content;
