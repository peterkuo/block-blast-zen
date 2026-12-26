# Block Puzzle

A calm, ad-free 8×8 and 10×10 tray-of-three block placement puzzle for iPhone, iPad, Android phones and tablets, and desktop browsers. Drag or tap pieces onto the board, clear full rows and columns, and chain combos within a 3-move grace window. Runs 100% locally in your browser with no backend, no account, and no ads.

Planned live URL (pending GitHub Pages deployment): `https://peterkuo.github.io/block-blast-zen/` · [Web App Directory](https://peterkuo.github.io/webApps/)

## Features

- **8×8 and 10×10 boards** with separate saved progress and best scores.
- **Instant play**: opens with a welcoming ready-to-clear starter board on your first visit.
- **Fair tray-of-three generator** that keeps boards playable when crowded.
- **Combo multiplier & grace meter**: clear lines within 3 placements to grow your multiplier; clear the whole board for a +300 bonus.
- **Comfortable controls**: touch drag lifts blocks above your thumb, plus tap-to-select/place and full keyboard support (`1–3`, Arrow keys, `Enter`/`Space`, `Z` to undo, `?` for Help).
- **Clear preview & undo**: optional line-clear highlights before dropping, 12-step Undo stack, and two-step New Game protection with a quick Undo toast.
- **Synthesized audio & light/dark themes**: optional wooden-chime Web Audio cues and warm Linen / Charcoal Walnut themes inside Help (`?`).
- **Offline single-file HTML**: save the current build anytime with `Ctrl+S`, `⌘S`, or **? → Download offline HTML**.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/block-blast-zen/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, board state, scores, and user actions. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. If you have a game in progress, reopen the app after finishing. Both modes can use their last complete copy offline.

With the page focused, use `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a fixed offline copy that never auto-updates.

For iPhone and iPad, use Safari’s Share menu and **Add to Home Screen**. For Android phones and tablets, open Chrome’s menu and choose **Install** or **Add to Home screen**. Launch once online to cache the app.

## Languages and privacy

Automatic follows the browser’s primary language (falling back to English if unsupported). Supports 18 languages from the Help (`?`) preferences menu. Game progress, best scores, and preferences stay strictly in your browser’s local storage.

## Version history

Open Help (`?`) and expand **Version history** while online to open or download archived fixed builds with isolated preferences.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Preview serves on [http://127.0.0.1:4173/](http://127.0.0.1:4173/). All 18 localized directory labels are stored in `tools/directory-names.json`.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
