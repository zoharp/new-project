# Decision Tree Schema Update

## New Table: step_options

Stores all options/branches for each step. Multiple options per step, each pointing to a next step.

```sql
-- Drop old columns from call_scripts (path_a_content, path_b_content)
-- These become options in step_options instead

CREATE TABLE IF NOT EXISTS step_options (
  id SERIAL PRIMARY KEY,
  step_id INTEGER NOT NULL REFERENCES call_scripts(id) ON DELETE CASCADE,
  option_label TEXT NOT NULL,  -- e.g., "They named a system", "Manual/Paper"
  option_content TEXT NOT NULL,  -- The script text for this option
  next_step_id INTEGER REFERENCES call_scripts(id) ON DELETE SET NULL,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_step_options_step_id ON step_options(step_id);
```

## Updated calls table column

Add tracking of which option was taken:
```sql
ALTER TABLE calls ADD COLUMN step_options_taken JSONB DEFAULT '{}';
-- Stores: {"step_4": "option_id_1", "step_5": "option_id_3"}
```

## Migration Path

1. Create step_options table
2. For Step 4, create 2 options:
   - Option A: "They named a system" → content from path_a_content → next_step_id = 5
   - Option B: "Manual/Paper" → content from path_b_content → next_step_id = 5
3. For other steps (1,2,3,5,6,7): Create 1 default option → next_step_id = (current+1)
4. Update navigation logic to fetch and follow options
5. Update UI to show options as decision buttons

## Navigation Logic

```
1. Load current step's options
2. Display each option as a button
3. User clicks option
4. Save option_id to call record
5. Navigate to next_step_id from selected option
6. If next_step_id is null, show end screen
```

## Admin Panel Changes

- Show options for each step
- Add/edit/delete options
- Set next_step_id for each option
- Reorder options via display_order
- Visual tree view showing relationships
