# Averis Classic Icons 1.0.1
Foundry VTT v14; system independent, including D&D5e 5.3.3. No dependencies.

Install via https://raw.githubusercontent.com/Daikaze/Light/main/module.json or [ZIP](https://raw.githubusercontent.com/Daikaze/Light/main/dist/averis-classic-icons-1.0.1.zip).

## Native appearance
Uses Foundry v14's documented foundry.canvas.containers.ControlIcon and CONFIG.controlIcons light/lightOff/sound/soundOff textures, not a custom graphic or black square. Native background disabled by default (new setting replaces the previous custom background). Native outline is visible when hovered or selected. Size, tint and opacity remain configurable. The original translate handle stays interactive; its visual dot is made transparent only after the native icon draws and restored when leaving the layer. The native radius handle remains unchanged. If drawing fails, the original marker is retained. GM editing layers only. No scene changes.

Native ControlIcon class exists in v13 and v14. Exact v13 pixel parity has not been verified; the transparent background is intentional. Test click, drag, double click, selection, zoom, layer switch and scene reload in a real v14 world. Pure/mocked tests are not a Foundry runtime test.
