const test = require("node:test");
const assert = require("node:assert/strict");
const {load} = require("./harness");

const MAIN = {x: 200, y: 15, width: 1000, height: 781};
const MINI = "vacs - mini mode";

function flags(w) {
    return {keepAbove: w.keepAbove, noBorder: w.noBorder, onAllDesktops: w.onAllDesktops};
}

function enterMini(w) {
    w.setCaption(MINI);
    w.resize(328, 48);
}

function leaveMini(w) {
    w.setCaption("vacs");
    w.resize(MAIN.width, MAIN.height);
}

for (const api of [5, 6]) {
    test(`KWin ${api}: mini mode is kept above, borderless and on all desktops`, () => {
        const w = load({api}).open({geometry: MAIN});
        enterMini(w);
        assert.deepEqual(flags(w), {keepAbove: true, noBorder: true, onAllDesktops: true});
        assert.deepEqual(w.frameGeometry, {x: 200, y: 15, width: 328, height: 48});
    });

    test(`KWin ${api}: leaving restores the main window`, () => {
        const w = load({api}).open({geometry: MAIN});
        enterMini(w);
        w.userMove(900, 600);
        leaveMini(w);
        assert.deepEqual(flags(w), {keepAbove: false, noBorder: false, onAllDesktops: false});
        assert.deepEqual(w.frameGeometry, MAIN);
    });

    test(`KWin ${api}: mini mode returns to where it was moved`, () => {
        const w = load({api}).open({geometry: MAIN});
        enterMini(w);
        w.userMove(900, 600);
        leaveMini(w);
        enterMini(w);
        assert.deepEqual(w.frameGeometry, {x: 900, y: 600, width: 328, height: 48});
    });

    test(`KWin ${api}: the title bar coming back does not end the restore of the main position`, () => {
        const w = load({api}).open({geometry: MAIN});
        enterMini(w);
        w.redecorate();
        w.userMove(900, 600);
        w.setCaption("vacs");
        // KWin adds the title bar only after the app acknowledged it, then moves the window as the
        // app grows back.
        w.redecorate();
        w.resizeCentered(MAIN.width, MAIN.height);
        assert.deepEqual(w.frameGeometry, MAIN);
    });
}

test("a main window the user keeps above stays above after mini mode", () => {
    const w = load().open({geometry: MAIN});
    w.keepAbove = true;
    enterMini(w);
    leaveMini(w);
    assert.equal(w.keepAbove, true);
});

test("a move made at the old size is applied again after the app resizes", () => {
    const w = load().open({geometry: MAIN});
    enterMini(w);
    w.userMove(900, 600);
    leaveMini(w);
    w.setCaption(MINI);
    // KWin pushes the main-sized window back on screen before the app has shrunk it.
    w._geometry = {...w._geometry, x: 280, y: 300};
    w.resize(328, 48);
    assert.deepEqual(w.frameGeometry, {x: 900, y: 600, width: 328, height: 48});
});

test("a user drag after the switch is not pulled back", () => {
    const w = load().open({geometry: MAIN});
    w.setCaption(MINI);
    w.userMove(50, 60);
    w.resize(328, 48);
    assert.deepEqual(w.frameGeometry, {x: 50, y: 60, width: 328, height: 48});
});

test("release candidate builds are handled", () => {
    const w = load().open({resourceClass: "vacs-rc", geometry: MAIN});
    enterMini(w);
    assert.equal(w.keepAbove, true);
});

test("other applications with the same title are ignored", () => {
    const w = load().open({resourceClass: "firefox", geometry: MAIN});
    enterMini(w);
    assert.deepEqual(flags(w), {keepAbove: false, noBorder: false, onAllDesktops: false});
});

test("vacs popups such as tooltips are ignored", () => {
    const w = load().open({normalWindow: false, geometry: MAIN});
    enterMini(w);
    assert.equal(w.keepAbove, false);
});

test("a window already in mini mode when the script loads is handled", () => {
    const windows = [];
    const probe = load({windows: []});
    const w = probe.makeWindow({caption: MINI, geometry: {x: 10, y: 10, width: 328, height: 48}});
    windows.push(w);
    load({windows});
    assert.deepEqual(flags(w), {keepAbove: true, noBorder: true, onAllDesktops: true});
});

test("a reopened window does not inherit the closed one's state", () => {
    const kwin = load();
    const first = kwin.open({geometry: MAIN});
    enterMini(first);
    first.userMove(900, 600);
    kwin.close(first);
    const second = kwin.open({geometry: MAIN});
    enterMini(second);
    assert.deepEqual(second.frameGeometry, {x: 200, y: 15, width: 328, height: 48});
});

const ABOVE = "vacs\u200b";

test("the always on top marker keeps the main window above", () => {
    const w = load().open({geometry: MAIN});
    w.setCaption(ABOVE);
    assert.deepEqual(flags(w), {keepAbove: true, noBorder: false, onAllDesktops: false});
    assert.deepEqual(w.frameGeometry, MAIN);
});

test("removing the marker restores the user's own keep above", () => {
    for (const userAbove of [false, true]) {
        const w = load().open({geometry: MAIN});
        w.keepAbove = userAbove;
        w.setCaption(ABOVE);
        w.setCaption("vacs");
        assert.equal(w.keepAbove, userAbove);
    }
});

test("leaving mini mode with always on top on keeps the window above", () => {
    const w = load().open({geometry: MAIN});
    w.setCaption(ABOVE);
    w.setCaption(MINI);
    w.resize(328, 48);
    w.setCaption(ABOVE);
    w.resize(MAIN.width, MAIN.height);
    assert.deepEqual(flags(w), {keepAbove: true, noBorder: false, onAllDesktops: false});
    assert.deepEqual(w.frameGeometry, MAIN);
});

test("turning always on top off during mini mode is applied when leaving it", () => {
    const w = load().open({geometry: MAIN});
    w.setCaption(ABOVE);
    enterMini(w);
    leaveMini(w);
    assert.equal(w.keepAbove, false);
});

test("a duplicate title suffix from KWin 5.27 is ignored", () => {
    const kwin = load({api: 5});
    const mini = kwin.open({geometry: MAIN});
    mini.setCaption(`${MINI} <2>`);
    assert.deepEqual(flags(mini), {keepAbove: true, noBorder: true, onAllDesktops: true});
    const above = kwin.open({geometry: MAIN});
    above.setCaption(`${ABOVE} <2>`);
    assert.equal(above.keepAbove, true);
});

test("repeated title changes to the same title change nothing", () => {
    const w = load({api: 5}).open({geometry: MAIN});
    enterMini(w);
    w.userMove(900, 600);
    w.setCaption(MINI);
    assert.deepEqual(w.frameGeometry, {x: 900, y: 600, width: 328, height: 48});
    leaveMini(w);
    w.setCaption("vacs");
    assert.deepEqual(w.frameGeometry, MAIN);
});
