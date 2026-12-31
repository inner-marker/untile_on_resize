# Plan: fix the three review findings

Covers the three problems found when reviewing `contents/code/main.js` against
KWin's 6.0-6.7 source. **Status: approved 2026-12-30; code written, manual checks
still to be run.** Settled decisions are in [decisions.md](decisions.md).

## Steps

| Step | Change | Files | Commit | Time | Status |
|---|---|---|---|---|---|
| 1 | Ignore moves | `contents/code/main.js` | `fix: untile only on resize and check nested tiles` | under 1 min (est. 1 min) | Done, manual check pending |
| 2 | State the minimum Plasma version | `README.md` | `docs: state that Plasma 6.4 or later is required` | under 1 min (est. 1 min) | Done |
| 3 | Check the whole tile layout | `contents/code/main.js` | `fix: untile only on resize and check nested tiles` | under 1 min (est. 2 min) | Done, manual check pending |

Total: about 1 min of agent work (est. 4 min), not counting the manual checks below.
Steps 1 and 3 edit the same lines, so they are committed together.

## Step 1: ignore moves

**Problem:** KWin sends `interactiveMoveResizeStarted` for moves as well as
resizes. When a snapped window is dragged away, KWin returns it to its pre-snap
size, but the script then forces the snapped size back on.

**Change:** return early unless the window is being resized. `client.resize` is
already set when the signal arrives.

```js
client.interactiveMoveResizeStarted.connect(() => {
	// this signal is also sent for moves, where kwin untiles the window itself
	if (!client.resize) {
		return;
	}
	// ...existing code
});
```

**Risk:** low. KWin already untiles moved windows without the script's help.

## Step 2: state the minimum Plasma version

**Problem:** the README says "Plasma 6", but `tile.unmanage()` first appears in
6.4. On 6.0-6.3 the call would throw an error and the window would stay tiled.

**Change:** say "Plasma 6.4 or later" in the README's introduction.

**Rejected alternative:** support 6.0-6.3 as well. Falling back to `client.tile = null` is
probably not enough: a comment in the script's previous version says that quick
tiles could not be reached through `parent.tiles`, so the old search over
`workspace.stackingOrder` would have to come back too. That means two code paths,
and testing on an old Plasma version.

## Step 3: check the whole tile layout

**Problem:** the script only looks at tiles with the same direct parent. In a
nested custom layout, KWin can also resize neighbours further up the tree, so
other windows can still be resized.

**Change:** go up to the root tile, then search everything below it.

```js
// the top of the layout that this tile belongs to
function rootTile(tile) {
	while (tile.parent) {
		tile = tile.parent;
	}
	return tile;
}

// whether any window other than client is in this tile or the tiles below it
function hasOtherWindow(tile, client) {
	return tile.windows.some(w => w !== client)
		|| tile.tiles.some(child => hasOtherWindow(child, client));
}
```

The condition in the handler becomes:

```js
if (tile?.parent && hasOtherWindow(rootTile(tile), client)) {
```

The existing comment about quick tiles sharing one root is updated to match.

**Effect on ordinary snapping:** none expected, because all quick tiles are direct
children of one root.

**Trade-off:** in a custom layout, a window is untiled if *any* other window is in
the layout, even one the resize would not have affected. Finding only the affected
tiles would mean copying KWin's neighbour search, which is not worth it here.

## Manual checks

The project has no automated tests, and the behaviour depends on a live KWin
session, so a person has to check it.

**Setup:** Plasma 6.4 or later. Install the changed script with
`kpackagetool6 --type=KWin/Script -u .` (`-i` the first time), then disable and
re-enable it in the KWin Scripts settings.

| # | Do this | Expected result |
|---|---|---|
| 1 | Snap two windows left and right, then resize one from the shared edge | Only that window changes size |
| 2 | Snap both again, then drag one away by its title bar | It returns to its pre-snap size, under the cursor |
| 3 | Snap two windows to the same half, then resize the front one | The window behind keeps its size |
| 4 | Snap one window with no others snapped, resize it, then snap a second window beside it | The second window fits the remaining space |
| 5 | In the tile editor (Meta+T), make one full-height tile beside a column split in two. Put one window in the full-height tile and one in the column (Shift+drag), then resize the column window from the edge they share | Only the column window changes size |

**If a check fails, note:** the Plasma version, Wayland or X11, the check's number,
and KWin's messages from around that time
(`journalctl --user --since "5 min ago" | grep -i kwin`).
