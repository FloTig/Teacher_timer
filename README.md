# ATC classroom timer

A Dutch-language Python Dash countdown for classroom projection, styled using [the ATC reference](ATC_STYLE_REFERENCE.md). Each browser tab runs an independent timer. No database or accounts are needed.

## Run locally

Python 3.12 is recommended.

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Open http://localhost:8050. Set `PORT` to use another port. Local development enables automatic server restart and browser hot reload when Python, CSS, or JavaScript files change. Restart an already-running server once to enable this setting.

## Use

- Set minutes and seconds, or choose a 1, 3, 5, 10, or 15-minute preset. The default is fifteen minutes. Valid durations are 00:01–99:59.
- Start, Pause/Resume, and Reset control the countdown. Reset restores the chosen duration. Changing the duration while paused prepares a fresh countdown.
- Press **⌘F (Command+F)** to toggle fullscreen (this replaces browser Find while the page is focused). Escape also exits. There is no fullscreen button. Fullscreen hides the teacher controls and pointer after five idle seconds **only while running**. Mouse movement, a tap, or keyboard activity reveals them. The first tap/click on the hidden interface only wakes the controls.
- Controls remain visible while they have keyboard focus. Escape exits fullscreen. Pausing or finishing reveals controls immediately.
- At zero, the display stays at 00:00, the background turns yellow, and a short two-note chime plays once. Sound is on by default and can be muted. Restart begins the chosen duration again.
- Open **Componenten** to add one or more text blocks with a title and assignment text. Select a component in the side panel to edit its content, width, height, and position. Changes appear immediately.
- Choose **Afbeelding toevoegen → Afbeelding uploaden** to select a PNG, JPG, WebP, or GIF (up to 10 MB). Images fit inside their component without cropping or stretching. You can add multiple images, replace them, enter an accessible description, and move, resize, or remove each block. Image files stay in the browser tab and are not uploaded to the server; refreshing clears them with the rest of the layout.
- The compact **Tijdinstelling** component contains the minutes/seconds inputs, presets, and Start/Reset buttons. Select it in **Componenten** to move or resize the entire control block. Minimum dimensions keep its controls usable; on narrow screens its buttons wrap.
- While the panel is open, drag components by their top edge and resize them using the bottom-right handle. Arrow keys on either handle also work (Shift moves in larger steps); the sliders provide another way to adjust the layout. The first text block is placed alongside the timer, or below it on a narrow board.
- **Klaar**, **Componenten**, or Escape closes the editor and hides its handles. The countdown keeps running during editing. Fullscreen controls stay visible while the editor is open; assignment text remains visible when controls hide.
- Refreshing the page resets everything. Tabs do not share state.

The timer uses a browser-side end timestamp rather than subtracting seconds on each update. It catches up when a delayed tab becomes active. A sleeping device or suspended browser cannot play an alarm at the exact deadline; completion is processed when execution resumes. Sound requires browser audio permission, initialised by a Start/Resume click. System mute still applies.

The app uses Museo Sans if installed, with Trebuchet MS/Arial fallbacks. It does not depend on an external font service or download licensed font files.

## Deploy on Railway

1. Push this project to a GitHub repository and create a Railway service from that repository.
2. Railway builds the Python app using `requirements.txt` and `.python-version`. The included `railway.json` starts Gunicorn and checks `/health`.
3. Generate a public domain in the service's Networking settings. No secrets, database, persistent volume, or extra environment variables are needed; Railway supplies `PORT`.
4. Check the deployment logs and open `/health` (expected: `{"status":"ok"}`). Open the app, start a short timer, enter fullscreen, and check sound on the actual classroom device.

Production command configured in `railway.json`:

```sh
gunicorn app:server --bind 0.0.0.0:$PORT --workers 2 --access-logfile - --error-logfile -
```

Debug mode is disabled in production under Gunicorn; it is enabled only when running `python app.py` locally. `/health` is the only extra HTTP endpoint; Dash supplies its standard page/layout/assets endpoints. All countdown state stays client-side, so workers do not need shared storage.

This project is prepared for Railway but has not been deployed to an account.

## Implementation

`app.py` defines the Dash layout and Flask health endpoint. A Dash clientside callback mounts the browser controller once. `assets/00_timer_core.js` owns pure timer transitions, while `assets/10_timer.js` handles browser events, rendering, fullscreen, idle state, and Web Audio. `assets/style.css` contains the ATC palette and responsive presentation.

`assets/05_components.js` owns the component registry and presentation board. Timer, time controls, and text are registered component types. New types can use `ATCComponents.register(type, definition)` before mounting: define `label`, `initial` percentage geometry (an object or a function of the board), `create()`, and optionally `addLabel`, `data()`, `fields`, `update(node, data)`, and `removable`. Optional `minimum(box, board)` defines minimum width/height percentages; board resizing rechecks these limits. The board provides selection, movement, resizing, and the shared inspector. The timer retains its existing DOM node and countdown controller. Geometry stays within the board and scales with its size; content is rendered as plain text. Layout and text are kept in memory for the current page session.

The controller intentionally owns display text and browser interactions; Python callbacks are not needed for countdown ticks. The timer's digits retain their position when controls hide, and hidden controls become inert. Reduced-motion preferences disable fades.

`assets/06_image_component.js` registers the image component separately. Components can provide `renderInspector(item, inspector, changed)` for custom controls and `dispose(item)` for cleanup. Image uploads validate format, size, and successful browser decoding before replacing the current image. Replaced, failed, and removed image blob URLs are released, and stale uploads cannot overwrite newer selections.

## Checks

```sh
pip install -r requirements-dev.txt
python -m pytest -q
```

Tests exercise the actual JavaScript via QuickJS: delayed updates, fractional pause/resume, duration validation, presets/reset, independent instances, idle conditions, wake-click suppression, mute, and once-per-run completion audio. Flask tests verify Dash bootstrap, static assets, health, and Railway configuration. The DOM/audio test adapter verifies controller logic, not browser rendering or real audio playback.

Before classroom use, verify in a real browser:

- 1024×768 and 1920×1080: digits fit and remain stationary while controls hide.
- Fullscreen: mouse/touch/keyboard wake, first click is consumed, focus keeps controls visible, Escape exits.
- A short timer: colour change, audible chime once, mute, and restart.
- Pause/resume, returning from a background tab, and two independent tabs.

Optional component browser checks use Playwright and an installed Google Chrome, with the app already running:

```sh
pip install playwright
python tests/check_components_browser.py
python tests/check_images_browser.py
# For another port: ATC_TEST_URL=http://localhost:8051 python tests/check_components_browser.py
```

These checks cover adding/editing/removing blocks, plain-text rendering, pointer and keyboard movement, resizing, countdown continuity, fullscreen idle behavior, and layouts at 390, 1024, and 1920 pixels wide. Screenshots are written to a temporary directory. Actual speaker output still needs checking on the classroom device.

## Logo and visual styling

The actual Alberdingk Thijm College logo is extracted from the supplied `Overzicht A3 AT schoollogos.pdf` (page 1, bottom-centre logo). `assets/atc-logo.png` is a transparent, high-resolution crop of the original artwork, with its original colours and lettering; it is not a recreated wordmark. The logo is stored locally and disappears with the teacher controls in dormant fullscreen.

The interface and accessible labels are in Dutch, including `lang="nl"`, button states, completion messages and validation notices. The refreshed styling uses a white logo header, a white control panel, peach surfaces, magenta actions, and navy timer digits.

Sound is toggled with the icon-only button (Dutch tooltip and accessible name). Icons: `charm:sound-up` and `charm:sound-mute`, downloaded from Iconify and served locally. Charm icons by Jay Newey are MIT licensed; see `CHARM-LICENSE.txt`. The timer has no status badge.
