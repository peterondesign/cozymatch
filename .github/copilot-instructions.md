# Repository Instructions

## Database & Testing Hygiene

- **Never test by inserting test data into the database** (including via browser/Playwright runs that trigger cloud autosync against Supabase). Mock or block Supabase RPC/network requests during automated or manual testing.
- **If inserting into the database is strictly unavoidable for a test**, immediately delete every inserted test row as part of the same test/verification step so only real production data remains in the database.
