# vacs KWin script

A KWin script for KDE Plasma on Wayland that gives [vacs](https://github.com/vacs-project/vacs) the
window behavior Wayland does not let applications set themselves.

- **Always on top:** while the "always on top" setting is enabled in vacs, the window stays above
  other windows. Turning the setting off restores a "Keep Above" you set yourself.
- **Mini mode:** the mini window stays above other windows, has no title bar, shows on all virtual
  desktops, and goes back to where you last moved it. When you leave mini mode, the main window
  gets its title bar, position and previous settings back.

Works with Plasma 5.27 and Plasma 6, for regular and release candidate builds of vacs. On X11 and
on other desktops the script is not needed or has no effect.

## Install

### From the KDE Store

System Settings > Window Management > KWin Scripts > Get New... and search for
"vacs window behavior". Enable "vacs window behavior" in the list and click Apply.

### From a release

Download the `.kwinscript` file from the
[latest release](https://github.com/vacs-project/kwin-script/releases/latest), then either use
"Install from File..." on the KWin Scripts page, or run:

```sh
kpackagetool6 --type=KWin/Script --install vacs-window-behavior-*.kwinscript   # --upgrade to update
```

On Plasma 5.27 use `kpackagetool5`. Enable the script on the KWin Scripts page afterwards.

To check that a downloaded `.kwinscript` was built by this repository's release workflow:

```sh
gh attestation verify vacs-window-behavior-*.kwinscript --repo vacs-project/kwin-script
```

## Limitations

- The remembered mini position lasts until vacs or KWin restarts. KWin scripts cannot store
  settings, so after a restart the mini window first appears where the main window was.
- The script recognizes vacs by its app id (`vacs` or `vacs-rc`) and reads its state from the
  window title: `vacs - mini mode` in mini mode, and a zero-width space (U+200B) appended to `vacs`
  while "always on top" is enabled. Because of that marker, the task manager tooltip shows the
  title as a second line.

## Development

The tests and the packaging need Node.js, in the version given in `.nvmrc` (nvm, fnm, and asdf
with `legacy_version_file = yes` in `~/.asdfrc` read it). KWin itself does not use Node.

```sh
npm test               # unit tests against a fake KWin workspace, Plasma 5 and 6 APIs
npm run package        # builds dist/vacs-window-behavior-<version>.kwinscript
```

To try a change in a running session:

```sh
kpackagetool6 --type=KWin/Script --upgrade package/
qdbus org.kde.KWin /KWin reconfigure
journalctl --user -f | grep -i kwin   # script errors and console output
```

### Releasing

1. Bump `KPlugin.Version` in `package/metadata.json` and merge it to `main`.
2. Run the Release workflow on `main` (Actions > Release > Run workflow) and approve the `release`
   deployment. It runs the tests, attests the build provenance, and has the vacs bot create the
   `v<version>` tag and a GitHub release with the `.kwinscript` attached. Release tags cannot be
   pushed by hand.
3. Upload the same file to the KDE Store listing and update the version there, so "Get New..."
   offers the update.

## License

Licensed under either of [Apache License, Version 2.0](LICENSE-APACHE) or [MIT license](LICENSE-MIT)
at your option.
