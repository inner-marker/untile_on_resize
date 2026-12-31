# Decisions

Settled decisions, numbered and dated.

## #001: Require Plasma 6.4 or later (2026-12-30)

The script supports Plasma 6.4 and later only. `tile.unmanage()` does not exist
before 6.4, and supporting 6.0-6.3 would need a second code path and testing on an
old Plasma version.
