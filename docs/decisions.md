# Decisions

Settled decisions, numbered and dated.

## #001: Require Plasma 6.4 or later, on Wayland (2026-12-30)

The script supports Plasma 6.4 and later only, in a Wayland session. `tile.unmanage()` does not exist
before 6.4, and supporting 6.0-6.3 would need a second code path and testing on an
old Plasma version.

Clarified after the second review: the X11 session uses a separate program,
`kwin-x11`, which has no `tile.unmanage()` in any version. X11 apps running in a
Wayland session are supported. A design for X11 sessions is kept in step 7 of
[plan.md](plan.md).
