function init() {
	const windows = workspace.windowList();
	for (const window of windows) {
		windowAdded(window);
	}
}

workspace.windowAdded.connect(windowAdded);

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

function windowAdded(client) {
	// interactiveMoveResizedFinished doesn't pass client for some reason
	//
	// remove window from tile when it is resized, and there are other windows in
	// the tile, or it is tiled with another window
	// this allows resizing a window, then snapping a window next to it
	client.interactiveMoveResizeStarted.connect(() => {
		// this signal is also sent for moves, where kwin untiles the window itself
		if (!client.resize) {
			return;
		}

		const tile = client.tile;
		// all quick tiles on a screen/desktop are children of one root tile, but
		// custom tiles can be nested deeper. check if there are any other windows in
		// any tile under the root (including behind this window in the same tile),
		// and untile if so
		if (tile?.parent && hasOtherWindow(rootTile(tile), client)) {
			// unmanage restores the pre-snap size, restore snapped size instead
			const geometry = client.frameGeometry;
			tile.unmanage(client);
			client.frameGeometry = geometry;
		}
	});

	// immediately removing tile on tileChanged stops us from snapping a window,
	// resizing it, and then snapping another window to fit that tile's resized size
}

init();
