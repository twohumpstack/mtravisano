# mtravisano.io

The portfolio of Micah Travisano, a front-end developer in Tokyo.

**Live site:** [mtravisano.io](https://mtravisano.io)

## Features

- **Light and dark themes** that follow your device's setting, with a toggle that remembers your
  choice.
- **English and Japanese** with a saved preference and direct links using `?lang=en` or `?lang=ja`.
- **Motion you can turn off**: the name decodes through half-width katakana over an animated wave,
  the skills list scrolls and the contact rings rotate. The Motion button stops all of it, and the
  device’s Reduce Motion setting takes priority.
- **Keyboard navigation** with a skip link, visible focus rings and overlapping cards that
  come forward on focus.

## Built With

Plain HTML, CSS and JavaScript: no frameworks and no build step. The background wave is drawn on a
`<canvas>`, the fonts (Space Grotesk and Inter) are hosted in this repository, and the language files
are `lang/en.js` and `lang/ja.js`. Keep the English fallback in `index.html` in sync with `lang/en.js`.

## Running It

Open `index.html` in a browser, or serve the folder with any local server
(for example, VS Code's Live Server).

## Credits

Micah Travisano chose the concept, design direction and features. Claude assisted with initial
coding and Codex with accessibility improvements. Space Grotesk and Inter are both distributed
under the SIL Open Font License (see `fonts/`).

---

© 2026 Micah Travisano. All rights reserved.
