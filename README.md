# Riftline

Defend the reactor at Kestrel Basin through 50 waves. Place towers on the marked pads, then buy upgrades or combine matching towers as enemies grow stronger.

[Play Riftline](https://curious-genie-632de0.netlify.app/) · [Open the live stress lab](https://curious-genie-632de0.netlify.app/?mode=lab)

## Play

The packaged build is in `dist/`. From this directory, run `node serve.mjs` and open [http://127.0.0.1:4173](http://127.0.0.1:4173). Node serves the static files already in the project. The game runs in the browser with local assets and no accounts, backend, or network services.

To edit the source, use Node.js 22.12 or newer and run `npm ci` followed by `npm run dev`. Run `npm run build` to regenerate `dist/`. Host the contents of `dist/` on any static web host.

On your first campaign visit, the three-step guide identifies the entry gate, reactor, tower pads, and game controls. Choose **Skip guide** to play immediately or use **How to play** in the header to reopen it. Help and restart confirmation pause an active wave. Closing either dialog restores the prior pause state.

1. Select a tower in the arsenal or press **1**, **2**, or **3**, then choose an empty build pad. Select an occupied pad to preview upgrades or sell the tower.
2. Drag a placed tower to highlight towers of the same type and level across the map. Drop it on a highlighted tower to upgrade the destination and free the original pad. You can also select the tower to keep, choose **Combine towers**, and activate a highlighted match. The surviving tower gains a level and a 10% shorter reload. Press **Esc** or release away from any match to cancel a drag.
3. Launch wave one with the button or **Space**. Five-second breaks give you time to spend wave bonuses. Launch early if your defense is ready. Use **1×**, **2×**, or **3×** to change speed and **P** to pause.

## Design decisions

| Decision | Reason |
| --- | --- |
| One winding route and 25 marked build pads | Players can read enemy movement at a glance and see each tower’s coverage before committing credits. Pads keep placement available by mouse, touch, and keyboard while leaving approach lanes open. |
| Vulcan, Mortar, and Cryo | Vulcan shoots quickly to catch skimmers. Mortar fires slowly and damages nearby enemies on impact. Cryo sacrifices damage for a movement slow and helps other towers hit grouped targets. |
| Five enemy roles | Raiders establish the baseline. Skimmers test coverage, Bulwarks resist Vulcan fire, Menders recover health, and armored Siege Cores close every fifth wave. Distinct shapes and colors supplement health bars and status rings. |
| 50 deterministic waves | Enemy counts and speed rise, health growth accelerates, and spawn intervals shorten. From wave 25, more Skimmers test gaps in coverage. Mortar splash rewards hitting groups together, while Cryo slows enemies and Vulcan covers targets between shell bursts. The forecast shows the current health and speed multipliers. |
| Paid levels and tower combination | Both routes increase damage, range, and fire rate up to level three. Combining spends a second tower for an extra reload bonus and frees its pad. The surviving tower gets a teal base ring and a combine icon and keeps both investments for 70% resale. The reload bonus applies once per tower. |
| Reactor health and independent score | Health governs survival. Kills and cleared waves add score. Both victory and defeat show the final score and a restart action. |
| React, Vite, Tailwind CSS, shadcn/ui, and Lucide | React composes the HUD, map controls, tower cards, and lab. Tailwind handles layout and shared styles. shadcn/ui-style source components use Radix for dialog focus and keyboard handling, CVA for variants, and Lucide for the icons. Vite builds a static bundle. |
| Responsive type and controls | Type scales with the viewport and browser settings. Desktop displays the arsenal, map, and inspector side by side and keeps the stress scene beside its measurements. Short desktop viewports scale the map, while narrow layouts stack the panels and allow vertical scrolling. Pointer Events support dragging with a mouse or touch, using the same eligibility rules as the inspector’s keyboard controls. A movement threshold preserves taps, and map rings identify valid drop targets. |
| Canvas 2D with procedural art and local sound | A static terrain layer stays behind the combat layer. Shared path coordinates align gameplay with the map. Sound is optional and synthesized with Web Audio. |

## Architecture and performance

`src/game.js` owns gameplay and `src/config.js` holds balance and map data. `src/session.js` runs a single `requestAnimationFrame` loop at a fixed 60 simulation steps per in-game second. It uses elapsed time, accumulates simulation steps, and interpolates positions when rendering. The speed control multiplies simulation time. A long frame is capped and switching tabs clears the accumulated time to avoid a catch-up burst. React subscribes through `useSyncExternalStore` and receives snapshots at up to 5 Hz during frame updates, with immediate snapshots after player actions.

`src/render.js` caches the terrain and redraws the dynamic layer each frame. The main bottlenecks were repeated vector drawing and scanning all enemies for each tower. The lab compares three modes with the same seed and workload. **Sprite cache** pre-renders enemy and projectile art into an atlas and skips offscreen draws. **Final build** adds a uniform spatial grid so each tower searches nearby cells. Both targeting modes prioritize the enemy closest to the reactor, with a stable tie-breaker.

Entity pools reuse enemy, projectile, and effect objects with dense active lists. Enemy statuses and projectile lifetimes advance in the central simulation. Effects are capped, and canvas backing resolution is capped at 1.5 device pixel ratio to bound pixel work. At campaign scale Mortar splash uses a direct scan of the usually small enemy list. The stress lab holds exact populations by recycling offscreen enemies and topping up resolved projectiles, with damage disabled to keep load stable between comparisons. It keeps the campaign session intact when switching views.

## Measure in your browser

Open **Stress lab**, keep the load fixed, and select **Baseline**, **Sprite cache**, then **Final build**. Capture an eight-second sample in each mode. The lab warms up for 1.5 seconds before collecting animation-frame intervals. The frame targets are at least 95% at 22.22 ms or faster and fewer than 5% above 33 ms. Simulation and Canvas times are CPU-side work measured with `performance.now()` and complement the frame intervals. See [NUMBERS.md](NUMBERS.md) for the recorded comparisons, environment, and campaign memory check.

Implementation references include [React external stores](https://react.dev/reference/react/useSyncExternalStore), [shadcn/ui for Vite](https://ui.shadcn.com/docs/installation/vite), [Tailwind’s Vite integration](https://tailwindcss.com/docs/installation/using-vite), [MDN Canvas optimization](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas), and [animation frame timing](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame).

Design references cover tower progression and spending one unit to strengthen another. [Ironhide on tower levels](https://www.ironhidegames.com/News/Details/487) · [Rush Royale on merge ranks](https://rr.my.games/en/news/57/welcome-to-update-320)
