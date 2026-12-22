Fixes bugs in the apps, the Terminal and shared utilities: input that was run or parsed wrongly, and emulators, workers, sockets and object URLs that stayed alive after an app closed.

It changes no file that #59 or #60 changes. A local trial merge of all three branches had no conflicts and passed `tsc`, ESLint and all 204 Jest tests.

## Input handling

- **Browser:** folder listings escape names, titles and shortcut comments, which were inserted as HTML. Names containing `#`, `%` or `?` open. Reload works on a listing. Typing a `javascript:` address searches for it instead of running it in the site's origin, and searches keep `&` and `#`.
- **Terminal:** `|` inside quotes is text, and repeated spaces are ignored. `..`, `folder/*.txt` and `copy file folder` resolve correctly. `python` and `qjs` print `false`, `0` and empty results. `touch` no longer empties an existing file.
- **Archives:** archives named like an Emscripten folder, such as `tmp.zip`, can be extracted.

## Closing and failing

- **V86 and JSDOS:** the emulator stops even if saving its state fails, or if the window closes while it is loading.
- **V86 on PCs with 32 GB or more:** Chrome 149 reports `deviceMemory` as 32 here, so v86 was asked for 4 GB and failed to start. The value is now limited to 8, which gives the machine 1 GB.
- **Messenger:** relay sockets close with the app, and saved seen messages are not overwritten before they have loaded.
- **Images and ffmpeg:** a failed resize falls back to the original image. JPEG XL and HEIC decoding rejects on a worker error or after 60 seconds. Workers, `ffmpeg` and URLs are released.
- **DX-Ball, Quake III, the emulator, PDF and the video player:** loops stop, and replaced or closed loads are dropped.

## Editors and shortcuts

- **Monaco Editor:** key listeners no longer stack up, so Ctrl+S saves once. An emptied file can be saved.
- **TinyMCE:** the folder and the title use the name the file was saved under.
- **Marked:** `#anchor` links scroll instead of loading the whole site in the frame.
- **Windows key:** a shortcut that leaves full screen no longer leaves the key held down.

## Checks

| Check | Result |
| --- | --- |
| ESLint, Stylelint, build | pass |
| `tsc --noEmit` | 1 error, also on `main`, fixed by #60 |
| Jest | 195 pass, 1 fails: `shell/model.spec.ts`, also on `main`, passes in the trial merge |
| Playwright, Chromium only | 172 pass, 6 skipped, 3 fail, also on `main` |

The three Playwright failures are two context menu item counts (File Explorer and the taskbar) and `nslookup`, because the test machine can't reach the name servers. CI runs neither Jest nor Playwright.

All 11 new Jest suites fail with `main`'s sources, as do eight Playwright tests that pass here: the five new Terminal tests, two of the three new Browser tests, and the existing `wsl` test. The third Browser test, sorting by name, passes on both.

**No automated test covers these fixes:** ffmpeg, successful HEIC and JPEG XL decoding, animated cursors, the console emulator, PDF, the video player, DX-Ball, Quake III, TinyMCE, Marked, OpenType and the isolated window loop. I opened and closed Marked, PDF, the video player, OpenType, DX-Ball, Quake III, TinyMCE, Space Cadet and ClassiCube in Chromium: all of them load, and none leaves an object URL behind. I did not test saving in TinyMCE, `#anchor` links in Marked, or anything in the console emulator, ffmpeg, HEIC, JPEG XL and animated cursors with real files, so try those before merging.

## Not fixed

Vim's cleanup checks `!loading` on a ref, so it never runs. Enabling it may close the window when another file is opened, so I left it alone.
