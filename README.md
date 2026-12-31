# BashundharaDrive

[Drive on GitHub Pages](https://almahfuz777.github.io/BashundharaDrive/)

Drive through Bashundhara Residential Area in Dhaka in a browser. Start on Sayem Sobhan Anvir Road, explore side streets and follow your position on a north-up minimap. A procedural coupe, four-wheel suspension and building collisions run locally.

## Start driving

Use Node.js 24, npm and a WebGL 2 browser with touch or keyboard input. From the repository root run

```sh
npm ci
npm run dev
```

Open [the local drive](http://127.0.0.1:31980) or the URL Vite prints. The first start downloads OpenStreetMap data through Overpass and builds local tiles. Restart the same command to resume an interrupted download. After preparation, keep the local server running and play without internet access. No keys, paid services or external models are required.

| Control | Action |
| --- | --- |
| W | Accelerate or brake while reversing |
| S | Brake, then reverse |
| A / D | Steer left / right |
| Space | Handbrake |
| R | Return to the starting road |
| M or click the minimap | Open the full map and pause driving |
| M or Escape | Close the map and resume driving |

**Phone or tablet** — Hold **Gas** with your right thumb and steer with the arrows on the left. Hold **Brake / Rev** to slow down and then reverse. Tap **Reset** to return to the starting road. Portrait and landscape are supported. Auto graphics selects Low for touchscreens.

**Map** — Tap the minimap or press **M** to pause. Pinch, scroll or use **+** and **−** to zoom from 1× to 8×. Drag to pan. Tap the zoom level to fit the entire map. Tap outside the popup or choose **Close** to resume.

**Find a place** lists OpenStreetMap landmarks by category. Choose one to zoom in and set your waypoint. Zoom in further for nearby schools, shops, clinics and street names. Place pins use mapped locations or the center of a site, so the nearest entrance may be elsewhere.

Tap or click the map to set or move a waypoint. Click the marker again, right-click the map or choose **Remove waypoint** to clear it. The orange marker shows the direction on the minimap, and the distance is measured in a straight line.

Engine and tire sounds start with the first driving input. Use the **Sound** button to mute them. Your browser remembers the setting.

Choose **Auto**, **Low**, **Medium** or **High** in the upper right. Low shortens the view distance and disables shadows. On a dual-GPU laptop, select the high-performance GPU for the browser if needed. The game warns near the map edge and resets the car if it leaves.

## Map coverage

The default extract spans approximately 6.1 × 3.2 km. Its rectangular bounds include surrounding streets to preserve access to the eastern extensions. The initial snapshot contains 1,860 road ways and 13,196 building footprints. A connected route reaches within 23 m of each mapped block label from A through N and P. The rectangle is an approximation of the neighborhood, and OSM detail varies by block.

Edit [location.json](location.json) and restart. Set `center` to latitude and longitude in decimal degrees. Use `bounds` in south, west, north, east order or add a positive `radius` in meters to override bounds. Remove or update the optional `spawnNear` latitude and longitude when changing areas. Also change `name`. Run `npm run map` to refresh the current extract. A failed refresh leaves the previous processed map available.

Road widths and building heights use mapped tags when available. Missing values use lane counts, road class, floor counts and building type. Some sidewalks and roadside trees are procedural. Terrain is flat. Bridges and tunnels share ground level visually, while the road graph uses OSM node connections. Water, trees and sidewalks are scenery. The car can drive off-road.

## Build and verify

| Command | Purpose |
| --- | --- |
| `npm run build` | Prepare the map, type-check and build the static site in `dist/` |
| `npm run preview` | Serve the current production build locally |
| `npm test` | Check map geometry, block connectivity, road spawn and vehicle physics |
| `npm run browser` | Build and drive the default route in Chrome with external requests blocked |
| `npm run profile` | Measure 60 seconds of repeated driving at 1080p on Medium |

The browser scripts use Playwright with installed Chrome, including phone and tablet emulation. The collision and intersection test uses the default Bashundhara spawn. Browser screenshots go to `.cache/`. Serve the production build over HTTP. Relative paths support GitHub Pages project sites.

Three.js batches static geometry and instances vegetation. Rapier runs at 60 fixed steps per second. The browser loads nearby building geometry and colliders from local tiles and releases distant tiles.

## Contributing

Start in [src/main.ts](src/main.ts) to follow startup and the fixed physics loop. Rendering and camera code live in [rendering](src/rendering), map tiles and scenery in [world](src/world), and the car, physics and sound in [vehicle](src/vehicle). The [UI](src/ui) owns the HUD and waypoint interactions.

Run the npm commands from the repository root. The [map scripts](scripts/map) convert OSM data into local meters, with X pointing east and Z south. Keep the road atlas and waypoint coordinates in that same space. Run both test commands above before submitting gameplay changes. The [browser checks](tests/browser.mjs) use the default Bashundhara route.

## Map credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The generated OSM-derived map database is provided under the same license. Retain attribution and license information when distributing the map.
