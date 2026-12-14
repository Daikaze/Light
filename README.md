# Averis Classic Icons 1.0.0

Foundry VTT v14; system-independent (including D&D5e 5.3.3). No dependencies.

## Install
Use this Manifest URL in Foundry's Install Module dialog:
https://raw.githubusercontent.com/Daikaze/Light/main/module.json

Alternatively download [the ZIP](https://raw.githubusercontent.com/Daikaze/Light/main/dist/averis-classic-icons-1.0.0.zip) and extract it into Data/modules/averis-classic-icons/ (module.json must be directly inside that folder), restart Foundry, then enable Averis Classic Icons in Manage Modules.

Open the Lighting layer or Ambient Sounds layer as GM. Configure Settings > Averis Classic Icons: separate light/sound toggles, screen-pixel size (16–96), hex color, dark background and opacity. Defaults: 32 px, white, background on, full opacity. Client settings apply on change.

The module overlays the existing v14 translation handle with Foundry's own configured control icon if its texture is available; otherwise it draws a similar vector bulb/speaker. The resize handle, field/radius and original input events remain intact. The enlarged hit area is restored on layer exit. GM only, active editing layer only; no scene/document changes. When the background is disabled or opacity reduced the native point can remain visible. A small periodic check while editing handles redrawn by Foundry; no player-side polling. No libWrapper dependency.

## Testing
node --test tests/*.test.mjs verifies pure helpers. Actual Foundry v14 runtime behavior has not been tested. Test circle/cone lights, hidden lights, ambient sound, pan/zoom, dragging, double-click editing, radius changes, layer switching, scene reload and disabling the module before use in a production world. If a custom layer changes the handle API, the module may leave the original markers unchanged. A warning in the browser console indicates a rendering error; disabling the module restores core visuals.
