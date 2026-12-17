// SPDX-License-Identifier: MIT OR Apache-2.0
// Works with KWin 5.27 (clients) and KWin 6 (windows).

const APP_IDS = ["vacs", "vacs-rc"];
const MINI_TITLE = "vacs - mini mode";
// vacs appends a zero-width space to its title while "always on top" is enabled.
const ABOVE_MARKER = String.fromCharCode(0x200b);

const NORMAL = "normal";
const ABOVE = "above";
const MINI = "mini";

const states = {};

function isVacs(w) {
    return w.normalWindow && APP_IDS.indexOf(String(w.resourceClass)) !== -1;
}

function stateOf(w) {
    const key = String(w.internalId);
    if (!states[key]) {
        states[key] = {mode: NORMAL, userAbove: false, main: null, miniPos: null, pending: null};
    }
    return states[key];
}

// KWin 5.27 appends " <2>" to the second of two windows with the same title.
function modeOf(caption) {
    const title = String(caption).replace(/ <\d+>$/, "");
    if (title === MINI_TITLE) {
        return MINI;
    }
    return title.indexOf(ABOVE_MARKER) !== -1 ? ABOVE : NORMAL;
}

function moveTo(w, pos) {
    const g = w.frameGeometry;
    if (g.x !== pos.x || g.y !== pos.y) {
        w.frameGeometry = {x: pos.x, y: pos.y, width: g.width, height: g.height};
    }
}

// KWin 5.27 scripts expose the content area only as bufferGeometry.
function contentSize(w) {
    const c = w.clientGeometry || w.bufferGeometry;
    return {width: c.width, height: c.height};
}

// The app resizes after the title changes, and KWin may defer or clamp a move made at the old
// size, so the target is applied again on the next geometry change that carries a new content
// size. Adding or removing the title bar changes only the frame, so it does not end this.
function settle(w, s, pos) {
    const c = contentSize(w);
    s.pending = {x: pos.x, y: pos.y, width: c.width, height: c.height};
    moveTo(w, pos);
}

function onGeometryChanged(w) {
    const s = stateOf(w);
    const p = s.pending;
    if (!p) {
        return;
    }
    const c = contentSize(w);
    const resized = c.width !== p.width || c.height !== p.height;
    moveTo(w, p);
    if (resized) {
        s.pending = null;
    }
}

function enterMini(w, s) {
    const g = w.frameGeometry;
    s.main = {noBorder: w.noBorder, onAllDesktops: w.onAllDesktops, x: g.x, y: g.y};
    w.noBorder = true;
    w.onAllDesktops = true;
    settle(w, s, s.miniPos || {x: g.x, y: g.y});
}

function leaveMini(w, s) {
    const g = w.frameGeometry;
    s.miniPos = {x: g.x, y: g.y};
    w.noBorder = s.main.noBorder;
    w.onAllDesktops = s.main.onAllDesktops;
    settle(w, s, s.main);
}

function onCaptionChanged(w) {
    const s = stateOf(w);
    const mode = modeOf(w.caption);
    if (mode === s.mode) {
        return;
    }
    if (s.mode === NORMAL) {
        s.userAbove = w.keepAbove;
    }
    if (s.mode === MINI) {
        leaveMini(w, s);
    }
    if (mode === MINI) {
        enterMini(w, s);
    }
    w.keepAbove = mode === NORMAL ? s.userAbove : true;
    s.mode = mode;
}

function track(w) {
    if (!isVacs(w)) {
        return;
    }
    w.captionChanged.connect(() => onCaptionChanged(w));
    w.frameGeometryChanged.connect(() => onGeometryChanged(w));
    const moveStarted = w.interactiveMoveResizeStarted || w.clientStartUserMovedResized;
    moveStarted.connect(() => {
        stateOf(w).pending = null;
    });
    onCaptionChanged(w);
}

const added = workspace.windowAdded || workspace.clientAdded;
const removed = workspace.windowRemoved || workspace.clientRemoved;
const windows = workspace.windowList ? workspace.windowList() : workspace.clientList();

added.connect(track);
removed.connect(w => {
    delete states[String(w.internalId)];
});
windows.forEach(track);
