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

---

# Round 2: findings from the second review

**Status: steps 5 and 6 written. The step 5 behaviour was tested and accepted; the
other manual checks have no recorded result yet.**
Checked against KWin 6.4, 6.7 and 6.8, and `kwin-x11` 6.4 and 6.7. The human's
session is Wayland on Plasma 6.8.

| Step | Change | Files | Commit | Time | Status |
|---|---|---|---|---|---|
| 4 | Try to reproduce the neighbour being resized | none | none | manual | Done: reproduced with a border drag |
| 5 | Put the tile back after an early resize | `contents/code/main.js` | `fix: keep neighbours in place when a resize starts` | under 1 min (est. 2 min) | Done: second version accepted by the human |
| 6 | Copy the window size before untiling | `contents/code/main.js` | `fix: keep neighbours in place when a resize starts` | under 1 min (est. 1 min) | Done, manual check pending |
| 7 | Support X11 sessions | `contents/code/main.js`, `README.md` | `feat: support Plasma X11 sessions` | est. 2 min | Not planned (decision #001) |

Total: about 1 min of agent work for steps 5 and 6 (est. 3 min), which share a commit.
Step 7 is not planned.

## Step 4: reproduce the problem first

**Problem:** on Wayland, `tile.unmanage()` only *requests* the untile. KWin keeps
resizing the old tile, and so its neighbours, until the app responds.

**Result so far:** the human tried Meta+right-drag and only the dragged window
changed size. That fits: KWin starts that resize on the button press, so an app has
usually responded before the pointer has moved far.

**Border drag: reproduced.** With Konsole and Dolphin on Plasma 6.8 (Wayland), quickly
dragging the shared border grew or shrank the other window by a few pixels, and then
it stopped. The human finds this acceptable, so step 5
was optional; the human chose to try it.

**Why it happens there:** when a border is drawn by KWin, it starts the resize and
applies the first movement in the same function call, so no app can respond in between.

To reproduce it:

1. Open two KDE apps, such as Dolphin and Konsole. Apps that draw their own title
   bar, such as most GNOME apps, take a different path.
2. Snap one left and one right.
3. Grab the shared edge and flick it quickly. Watch the *other* window closely.
4. Repeat about ten times, snapping both windows again each time.

## Step 5: put the tile back after an early resize

**First version, failed the manual test:** it put the tile back as soon as the window
had left it (`tileChanged`). The human snapped Konsole left and Dolphin right, dragged
the shared border left, then snapped Konsole left again. Konsole got its original half
back, but Dolphin kept the shifted size, so they overlapped slightly.

**Likely cause:** KWin had already asked Dolphin to take the shifted size, but Dolphin
had not applied it yet. When asked to go back, KWin compared the request with Dolphin's
*current* size, saw no difference and sent nothing (6.8.4 `xdgshellwindow.cpp:148`).
Dolphin then applied the shifted size. This comes from reading the source and was
reproduced in a mock, not traced in a live session.

**Change:** remember the tile's geometry just after untiling, and put it back when the
resize ends (`interactiveMoveResizeFinished`). By then the neighbour has normally
applied the shifted size, so KWin accepts the request to change it back.

**Why copy after untiling:** emptying a tile can make KWin reset the split to 50%, and
that reset must be kept.

**Result:** tested with Konsole and Dolphin on Plasma 6.8 (Wayland). Dolphin's size
reverts when the mouse button is released, even after holding the border for a second
or two. The human accepts this.

**Risks:** the neighbour stays shifted by a few pixels until the mouse is released. If
an app is so slow that it has not responded by then, it can still keep the shifted size.

**To revert:** in the resize handler, change `untile(client, tile)` back to
`tile.unmanage(client)` and reinstall. Reverting the commit works too, but also undoes
step 6.

## Step 6: copy the window size before untiling

**Problem:** `const geometry = client.frameGeometry` may be a live link rather than a
copy. This was seen in Qt 5; Plasma 6 uses Qt 6, where it has not been tested. For X11
apps, the script could then write the pre-snap size back.

**Change:** `const geometry = copyRect(client.frameGeometry);`. It is safe either way.

## Step 7: support X11 sessions

**Problem:** the X11 session uses a separate program, `kwin-x11`. It has no
`tile.unmanage()`, and its quick tiles are missing from `parent.tiles`, so the script
finds no neighbours and does nothing.

**Detection:** check for the feature, not the session type:

```js
if (tile.unmanage) {
	tile.unmanage(client);
} else {
	client.tile = null; // kwin-x11
}
```

**Finding neighbours:** compare root tiles instead of searching down the tree. Quick
tiles have a `parent` in both versions, so one search should work for both and would
replace `hasOtherWindow`:

```js
// whether any window other than client is tiled in the same layout
function sharesLayout(tile, client) {
	const root = rootTile(tile);
	return workspace.windowList().some(w =>
		w !== client && w.tile && rootTile(w.tile) === root);
}
```

**Risks:** this changes the search that already works on Wayland, so checks 1-5 must
be run again. X11 support also needs testing in an X11 session, and `kwin-x11` is not
installed on the human's machine.

## Extra manual checks

| # | Do this | Expected result |
|---|---|---|
| 6 | Run the border flick from step 4 | The other window may shift a few pixels, but returns to its original size when the mouse is released |
| 7 | Start a resize of a snapped window, then press Escape | The window returns to its tile and the other window is unchanged |
| 8 | After check 1, snap the resized window back to the same side | It snaps normally. **Passed** with Konsole; the README's outdated note was removed |
| 9 | Repeat check 1 with an X11 app running on Wayland | Same result as check 1 |
| 10 | Snap Konsole left and Dolphin right, drag the shared border left, release, then snap Konsole left again | The two windows meet exactly, with no overlap or gap |
