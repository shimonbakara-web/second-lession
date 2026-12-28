-- 003: Remove the shared table from 002.
-- Decision: we keep login (table user_data from 001). The shared table was never used
-- on the live site and is empty.

drop table if exists public.shared_data;
