# LINTIK! — The Ultimate Pinoy Online Paputok

*Walang usok. Walang gastos. Puro sabog!*

Launch 3D fireworks over Manila Bay, collect six achievements and unlock the eighth paputok with a 10× combo.

## Open the game

Open `index.html` in your browser, or visit [localhost/fireworks](http://localhost/fireworks/) with XAMPP running. If you downloaded the ZIP, extract the whole folder first. The standalone `LINTIK.html` export can also run by itself.

Direct file opens use `assets/lintik.offline.js`, which includes Three.js, GSAP, the skyline, music and icons. HTTP hosts use local ES modules and can fall back to the same bundle if module loading fails. Neither launch path requires an installation or an internet connection. Browser storage is separate for local files and web addresses.

## Play

Select **Paputok Now!** to start scoring. The welcome screen automatically plays the show around the animated logo with quieter fireworks effects. You can try launches there without changing your records. Tap or click the sky, hold for just over a second to fully charge, drag to leave a trail or double-tap for bonus stars. Several fingers can launch simultaneously. The firing prompt returns after 4.5 seconds of idle play.

| Control | What happens |
| --- | --- |
| Space | Fire the selected paputok at a random spot |
| R | Fire a random unlocked paputok |
| 1–9 | Select from the collection (9 for Bagong Taon) |
| P | Open the collection and its mystery pick |
| A | Start or stop the looping Auto Show |
| M | Mute or unmute |
| C | Download a watermarked PNG of the sky |
| H | Open instructions |
| Esc | Close a panel, stop a mode or return to the welcome screen |

Keep launches less than 1.8 seconds apart to build a combo. Only your own launches count toward your totals. **Party Mode** randomly launches until stopped. **Bossing Mode** turns your launches gold and raises their power. **Countdown** uses the device’s next January 1 at local midnight. If you switch tabs across midnight, the finale plays once on return. The next countdown targets the next New Year.

**Bagong Taon** writes “Happy New Year!” and “May liwanag sa bawat bukas.” in sparks. Press **9** then **Space** to try it. It also plays near the beginning of both shows and at midnight in Countdown.

**Auto Show** repeats a sequence of 52 launches every 32 seconds until you select **Stop Show**, press **A** or **Esc**, switch modes or return home. Each pass features all nine paputok, including a preview of the secret Lintik Mode that leaves your unlock progress intact. The camera moves around the bursts while the rockets cross the bay at different depths. Reduced motion retains the featured launches, removes the accompanying volleys and keeps the camera still. Edit the timing, landing positions and depths in `assets/js/data/autoShow.js`.

<details><summary>Secret controls</summary>

Type **LINTIK** to unlock and launch the ultimate combination. Type **BOSSING** to enter golden mode. Click the welcome logo five times to unlock Lintik Mode.

</details>

## Settings

The website requests sound while loading the graphics. When autoplay is allowed, the home show starts immediately. If the browser blocks sound, click or tap anywhere on the animated entry screen, or press **Enter** or **Space**. That single action starts the home show with audio. The prompt is skipped when the game is muted or both audio channels are silent. GitHub Pages and Vercel both follow the visitor’s [browser autoplay rules](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay).

Mute and volume settings apply to both shows. The optional soundtrack starts at zero volume. Raise **Background music** to hear it. Spoken lines use a local Filipino or English device voice when available. On-screen messages work without a voice. Preferences and progress stay in this browser under `lintik.v1`. **Reset progress** clears records and unlocks after confirmation and keeps your display and sound settings.

The game includes bright flashes. Reduced motion follows the device preference on first use. It disables camera movement, shake and slow motion, reduces particle counts, dims burst lighting and slows automatic launches. The effect can still flash.

## Publish on GitHub Pages

1. Copy `index.html`, `.nojekyll`, `assets/` and `vendor/` to the root of the repository’s publishing branch. If using the ZIP, extract its contents first.
2. In **Settings → Pages**, choose **Deploy from a branch**, select the publishing branch and **/(root)**, then save. See [GitHub’s publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
3. Once the deployment finishes, open the URL shown in Pages. Check a launch, the collection, sound and a screenshot. All URLs are relative, including paths inside modules and CSS.

## Publish on Vercel

Import the GitHub repository with the repository root as the project root. The included [vercel.json](vercel.json) sets the build command to `npm run build` and the [output directory](https://vercel.com/docs/project-configuration/vercel-json#outputdirectory) to `public`. Each build copies `index.html`, `assets/` and `vendor/` there. GitHub Pages continues to use the files at the repository root.

## Rendering and project layout

- `assets/js/engine/Skywriting.js` samples local fonts once to place the sparks. A Three.js point shader animates the greeting and quote, with a Lite mode for devices without WebGL.
- `assets/js/engine/Stage.js` manages the Three.js scene, perspective camera, ray projection, camera tweens and optional RenderPass → UnrealBloomPass → OutputPass pipeline.
- `Particle.js` renders three reusable instanced point pools. GLSL samples each spark’s trajectory analytically, including drag, gravity, depth, fading and glitter. The high preset caps the pools at 48 rockets, 4,400 long-trail sparks and 8,400 small sparks or smoke puffs. No particle texture files are required.
- `Physics.js` solves the launch velocity for an exact 3D destination. The CPU and shaders share the same motion equations so falling embers and secondary sparks branch from their moving parent stars. `Patterns.js` contains the ten shapes, rotation rates and secondary bursts. `FireworksEngine.js` schedules shots and updates GPU buffers using elapsed seconds.
- `FireworkSound.js` pans launches across the stereo field, delays and filters distant bursts, and sends each voice through a shared stereo reverb. Web Audio supplies an independently synthesized layer even if the sound files cannot load.
- `Environment.js` combines the bay painting with procedural stars, haze, changing sky illumination and water reflections. A procedural skyline is available if the painting fails to load.
- The renderer caps resolution and steps down quality after two consecutive two-second windows below 31 FPS. Low quality bypasses bloom. If WebGL 2 fails to initialize, `LiteStage.js` projects the same trajectories into a simpler 2D view without the camera or bloom. Rendering and sound pause in a hidden tab.
- `assets/js/modules/` handles controls, audio, progression, storage and UI. Adjust defaults in `assets/js/config.js` and the collection in `assets/js/data/paputok.js`.

## Development checks

Hosted source changes are picked up on refresh. After changing the source or media, rebuild the direct-open copy with `npm ci` followed by `npm run build` before packaging. To also export a self-contained file use `npm run build -- LINTIK.html`. The build tool is a development dependency only.

With Node 22.12+ available for development, run `node tests/physics.mjs`, `node tests/patterns.mjs` and `node tests/game.mjs`. The checks cover projection-independent launch timing, sphere sampling, all ten patterns, countdown rollover, combo expiry, idle prompts and Auto Show loops.

With the full source served over HTTP, `tests/stage.html` checks projection, the WebGL draw count and pool reuse. Click `tests/engine.html` to cycle through the nine shots. For the optional browser checks, use Python with Playwright and an installed Chrome, then run `python tests/browser.py`. Set `LINTIK_URL` for another host, including the trailing slash. The browser checks use temporary profiles.

Run `python tests/audio.py` to measure the game's audio output in Chrome. It checks immediate playback with autoplay allowed, the first click, tap or keypress with autoplay restricted, and the mute control.

## Credits

- Three.js 0.160.1 and its matching post-processing modules are bundled under [MIT](vendor/three/LICENSE).
- GSAP 3.12.5 is bundled with its [license notice](vendor/gsap/gsap-core.js). See the [GSAP license](https://gsap.com/standard-license/).
- Font Awesome Free 6.7.2 SVG icons by Fonticons, Inc. are included with [license and attribution](vendor/fontawesome/LICENSE.txt).
- Inter and Space Grotesk are included under the [Inter](vendor/fonts/inter-OFL.txt) and [Space Grotesk](vendor/fonts/spacegrotesk-OFL.txt) Open Font Licenses.
- The original title lettering and lightning mark are SVG. The static [bay artwork](assets/images/manila.png) was generated using the built-in image generator. The [generation prompt](ARTWORK.md) is included in the source.
- Sound generated the optional [instrumental loop](assets/audio/fiesta.mp3) and the [launch](assets/audio/lift.mp3), [burst](assets/audio/burst.mp3) and [crackle](assets/audio/crackle.mp3) effects. The effects are trimmed, faded and level-adjusted for playback with synthesized whistles, low-frequency impacts and arcade cues.
