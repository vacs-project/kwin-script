const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(
    path.join(__dirname, "../package/contents/code/main.js"),
    "utf8",
);

function signal() {
    const handlers = [];
    return {
        connect: fn => handlers.push(fn),
        emit: (...args) => handlers.forEach(fn => fn(...args)),
    };
}

let nextId = 1;

const TITLE_BAR = 28;

// Applies geometry synchronously and emits frameGeometryChanged from the setter, as KWin 5.27
// does. The title bar follows noBorder only on redecorate(), which KWin 6 does once the app has
// acknowledged the change, keeping the content in place.
function makeWindow(api, {resourceClass = "vacs", caption = "vacs", normalWindow = true, geometry}) {
    const moveStarted = signal();
    const w = {
        internalId: `{${nextId++}}`,
        resourceClass,
        normalWindow,
        keepAbove: false,
        noBorder: false,
        onAllDesktops: false,
        caption,
        captionChanged: signal(),
        frameGeometryChanged: signal(),
        _geometry: {...geometry},
        _titleBar: TITLE_BAR,
        _content() {
            const g = this._geometry;
            return {x: g.x, y: g.y + this._titleBar, width: g.width, height: g.height - this._titleBar};
        },
        get [api === 6 ? "clientGeometry" : "bufferGeometry"]() {
            return this._content();
        },
        redecorate() {
            const c = this._content();
            this._titleBar = this.noBorder ? 0 : TITLE_BAR;
            this.frameGeometry = {
                x: c.x,
                y: c.y - this._titleBar,
                width: c.width,
                height: c.height + this._titleBar,
            };
        },
        get frameGeometry() {
            return {...this._geometry};
        },
        set frameGeometry(g) {
            this._geometry = {x: g.x, y: g.y, width: g.width, height: g.height};
            this.frameGeometryChanged.emit();
        },
        setCaption(c) {
            this.caption = c;
            this.captionChanged.emit();
        },
        resize(width, height) {
            this.frameGeometry = {...this._geometry, width, height};
        },
        resizeCentered(width, height) {
            const g = this._geometry;
            this.frameGeometry = {
                x: g.x + Math.round((g.width - width) / 2),
                y: g.y + Math.round((g.height - height) / 2),
                width,
                height,
            };
        },
        userMove(x, y) {
            moveStarted.emit();
            this.frameGeometry = {...this._geometry, x, y};
        },
    };
    if (api === 6) {
        w.interactiveMoveResizeStarted = moveStarted;
    } else {
        w.clientStartUserMovedResized = moveStarted;
    }
    return w;
}

function load({api = 6, windows = []} = {}) {
    const added = signal();
    const removed = signal();
    const workspace =
        api === 6
            ? {windowAdded: added, windowRemoved: removed, windowList: () => windows}
            : {clientAdded: added, clientRemoved: removed, clientList: () => windows};
    vm.runInNewContext(source, {workspace, console});
    return {
        open(options) {
            const w = makeWindow(api, options);
            added.emit(w);
            return w;
        },
        close(w) {
            removed.emit(w);
        },
        makeWindow: options => makeWindow(api, options),
    };
}

module.exports = {load};
