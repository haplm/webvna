-- Add per-measurement capability token hash so contributors can update or delete their own
-- submitted measurements without requiring user accounts.

ALTER TABLE measurements ADD COLUMN manage_token_hash TEXT;
