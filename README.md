# Happy Birthday — Level 20 Unlocked: voxel birthday cake + letter

A real-time, interactive birthday page: a 20-candle voxel cake is "baked" layer by layer in front of you, sitting on a wooden table with a sealed envelope. Blow out the candles, make a wish, then click the envelope — its flap opens in 3D, the paper rises, and the letter card slides up from below like a real handwritten sheet.

No build step, no framework, no video. Just open `index.html`.

**Live:** https://carlsibug98-spec.github.io/birthday-ni-drie/

## Open it

- **Easiest:** double-click `index.html` (works straight from disk; fonts are embedded so the letter renders offline).
- **Or serve the folder** (handy for testing on a phone on the same Wi-Fi):

  ```powershell
  cd birthday-20
  python -m http.server 8765 --bind 127.0.0.1
  ```

  then open `http://127.0.0.1:8765/index.html`.

The page needs a browser with WebGL (Chrome, Edge, Firefox, Safari — desktop or mobile). Sound is generated with Web Audio and only starts after your first tap/click/keypress, as browsers require.

## Controls

| Action | Mouse / touch | Keyboard |
| --- | --- | --- |
| Blow out the candles (after the cake finishes baking) | Click/tap the cake, or the **Blow the candles** button | `Space` |
| Make the wish again / re-bake the cake | **Replay** button | `R` (or `Space` once the wish is granted; close the letter first) |
| Open the letter | Click/tap the envelope on the table, or the **Letter** button | `L` |
| Close the letter | `×` button, or click/tap outside the card | `Esc` |
| Look around | Drag the scene | Arrow keys |
| Zoom | Mouse wheel / pinch | — |
| Resume the slow automatic camera | Double-click the scene | `A` or `T` |
| Toggle the birthday tune | **Music** button | `M` |
| Scroll the letter | Mouse wheel / touch drag | `↑` `↓` `PageUp` `PageDown` `Home` `End` while the letter is open |

The envelope shows a pointer cursor on hover. While the letter is open, `Tab` cycles between the close button and the letter, so keyboard focus stays inside the card.

## The letter

- The letter copy lives in `config.js` (`letterTitle`, `letter` array, `from`). Paragraphs are rendered verbatim as separate paragraphs, so the Taglish stays exactly as written, including the `🤜🤛` and the em dash (`\u2014`) in `config.js`.
- The sign-off is split at the **last comma** in `from`: everything before it becomes the right-aligned "— pogi mong kaibigan," line, everything after it becomes the bold signature line ("Jude Pogi").
- The card looks like a folded sheet of ivory letter paper: two fold creases, stacked sheets beneath, a red wax seal and "sealed with a wish" at the bottom. The typeface is **Caveat** (handwriting) for the letter, embedded locally via `letter-fonts.css`; the small labels use the page's monospace stack.
- The scrollbar is a slim ink-colored pill on the right edge of the paper. It is completely hidden at rest and only fades in while you are actually scrolling; it fades out again about a second after you stop. The native scrollbar is hidden. When the letter overflows, soft fades at the top/bottom edge hint that there is more to read.
- On common laptop and phone sizes (e.g. 1440×900, 1280×800, 1024×768, 1366×650, 390×844, 375×812, 412×915) the whole letter fits on one sheet without scrolling; on shorter screens (e.g. 360×640, 636×482 landscape) the same card scrolls smoothly.
- Opening is animated in real time: clicking the envelope swings the 3D flap back and lifts the paper; the card slides up once the paper starts rising. Closing reverses both (card drops, paper folds back, flap closes). `R` resets everything while the letter is closed.
- The top of the card reads "A LETTER FOR *name*" with the name handwritten on the underline; the full name fits on one line from 320px-wide phones up.
- On phones the top-left tagline wraps neatly onto two lines so it never collides with the badge.

## What the page says

- Top-left tagline: **PARA SA BIRTHDAY BOI NA SI DRIETOTOT** (`brand` in `config.js`).
- After the candles are blown, the big headline reveals **"Para sa Birthday Boi na si Drietotot"** with **"Level 20 unlocked"** underneath (the number follows `age`).
- Top-right badge: **20 LEVEL UNLOCKED** while the cake bakes / waits, **20 WISH GRANTED** after the wish.

## Personalize it

Edit `config.js`:

```js
window.BDAY = {
  name: 'John Andrie Bael Tan',          // the name on the letter card ("A LETTER FOR ...")
  age: 20,
  from: 'pogi mong kaibigan, Jude Pogi', // split at the last comma into the two sign-off lines
  brand: 'PARA SA BIRTHDAY BOI NA SI DRIETOTOT',
  letterTitle: 'Kapatid kong Drietotot,',
  letter: [
    // one string per paragraph
  ],
  photo: '',                            // optional: "photo.jpg" next to index.html
};
```

- `name` is the name written after "A LETTER FOR" at the top of the letter card (default "John Andrie Bael Tan").
- `age` changes the "Level 20 unlocked" subline, the top-right badge, and the document title.
- `brand` is the small tagline at the top left (default "PARA SA BIRTHDAY BOI NA SI DRIETOTOT").
- The post-blow headline "Para sa Birthday Boi na si Drietotot" is fixed in `app.js` (search for `headline`).
- `photo` — put an image next to `index.html` and set `photo: 'photo.jpg'` to show a small taped photo in the letter. Leave it empty to keep the letter text-only. If the image fails to load it is silently skipped.
- The letter text is taken from `config.js`; `\u2014` in the strings renders as an em dash. Keep the quotes valid JavaScript.

**Quick overrides without editing files:** add URL parameters `name`, `age` and `from`, for example:

```
index.html?name=Arjun&age=20&from=pogi%20mong%20kaibigan%2C%20Jude%20Pogi
```

(If the name is long, the underline text shrinks to fit and only truncates with an ellipsis on very narrow screens.)

Only `name`, `age` and `from` can be overridden from the URL; the letter body, title, brand and photo come from `config.js`.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Page shell, styles, letter card markup. |
| `letter-fonts.css` | Embedded Caveat font (Latin + Latin Extended) as base64 `@font-face` rules, so the handwritten letter works offline. |
| `Caveat-OFL.txt` | SIL Open Font License 1.1 for Caveat. |
| `config.js` | All personalization (name, age, brand, letter, sign-off, photo). |
| `cake.js` | Builds the voxel cake, table, candles and the envelope (body, flap, paper) geometry. |
| `glyphs.js` | Tiny 3×5 voxel font used for the 3D lettering. |
| `app.js` | Rendering, camera, envelope/letter state machine, letter UI (scroll rail, focus trap, modal open/close), particles, audio and input. |

## Notes

- The page is fully client-side and static; nothing is sent anywhere.
- For a public link, upload the contents of this folder to any static host (GitHub Pages, Netlify, Cloudflare Pages, …). `index.html` must stay in the same folder as the other files.
- Tested on Chromium (desktop and mobile viewports). Reduced-motion users get the same content with transitions and the camera sway shortened (`prefers-reduced-motion: reduce`).
