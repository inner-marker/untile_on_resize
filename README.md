# Untile on Resize

I hate tiling windows

Allows resizing snapped windows by untiling them when they are resized in Plasma 6 kwin.
Requires Plasma 6.4 or later, in a Wayland session.
See [Notes](#notes) for some quirks of kwin tiling.

![demo](demo.gif)

## Install

From the repo root:

```sh
kpackagetool6 --type=KWin/Script -i .

# to update, use -u, then disable and re-enable script
kpackagetool6 --type=KWin/Script -u .
```

Then go to Settings -> Window Management -> Kwin scripts -> checkbox

## What it does

When you start resizing a snapped (tiled) window, and another window is snapped in the
same layout, the script removes the window you are resizing from its tile. Only that
window changes size, so you can make overlapping windows.

"Same layout" means the same screen and virtual desktop, and either:

- KWin's normal left/right/top/bottom/corner snapping, including another window
  behind yours in the same tile, or
- your custom tile layout (Meta+T), including nested tiles.

| Action | Result |
|---|---|
| Resize a snapped window that shares a layout | It leaves its tile and resizes alone |
| Resize a window that is snapped alone | It stays in its tile, and the tile changes size. The next window you snap beside it fits the remaining space |
| Move a snapped window | Normal KWin behavior: it returns to its size from before snapping |
| Snap a resized window again | It snaps to the tile as usual |

## Notes

- **The other window may shift by a few pixels while you drag.** KWin keeps resizing
  the old tile until the app responds, and scripts can't prevent that. The script puts
  the other window back when you release the mouse button. An app that is too busy to
  respond during the whole drag may keep the shifted size.
- **Minimized windows count.** A minimized window that is still snapped also causes the
  window you resize to leave its tile.
- **Custom layouts are treated as a whole.** Any other window in the layout counts, even
  one that the resize would not have affected. This includes floating tiles.
- **X11 sessions are not supported.** They use a separate version of KWin without the
  function this script needs. X11 apps in a Wayland session should work.

## Why a script is needed

- KWin resizes windows that are snapped together as a group, and an option to turn that
  off was marked as won't implement.
  <https://invent.kde.org/plasma/kwin/-/merge_requests/5665>
  - Open bug report asking for an option to disable this: <https://bugs.kde.org/show_bug.cgi?id=472369>
  - Open merge request adding an option to untile windows on resize (may only cover custom tiling):
    <https://invent.kde.org/plasma/kwin/-/merge_requests/10338>
