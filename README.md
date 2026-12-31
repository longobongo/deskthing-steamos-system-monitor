# System Monitor for DeskThing (SteamOS)

![System Monitor on a Spotify Car Thing, sitting on top of a Steam Machine](docs/steam-machine-setup.png)

A live Steam Machine dashboard for the Spotify Car Thing running [DeskThing](https://deskthing.app).

This is a SteamOS fork of [System Monitor](https://github.com/mohdbushnaq/deskthing-system-monitor) by **CutSmokey**, which is made for Windows PCs. This fork reads the sensors SteamOS provides and adds a Steam Machine theme.

![Steam Machine theme](docs/steam-machine.png)

## Features

- **Six tiles you can rearrange.** The left side holds two tiles (or one large CPU panel) and the right side is a 2×2 grid. Each slot can show any tile: tap one on the Car Thing to change it.
- **Tiles:**
  - CPU: load, temperature, 1-minute graph and per-core bars
  - Clock and date, with optional seconds
  - RAM
  - Disks: `/home`, SD cards and external drives
  - GPU: load, temperature, VRAM and power
  - GPU memory
  - CPU temperature
  - Network up and down, with totals since boot
  - Fans
  - Claude usage: session, weekly and per-model (e.g. Fable) limits as rings
  - CPU clock (SteamOS doesn't let apps read CPU power, so that shows "—")
  - Uptime and PC name
- **Themes:** Steam Machine, dark, light, or auto (light by day and dark by night, at hours you choose).
- **Sizing:** separate sliders for text size, number size and graph size, plus an accent colour.
- **Refresh rate:** from 0.25 s up to 5 s.
- **3D preview:** a live 3D view of the dashboard in your browser at `http://localhost:8893/`. To open it, turn on *Open the 3D Car Thing preview after saving* in the app settings and press Save.

| Dark theme | Light theme |
| --- | --- |
| ![Dark theme](docs/dark.png) | ![Light theme](docs/light.png) |

| One large CPU panel | Tile picker |
| --- | --- |
| ![One large CPU panel](docs/full-cpu-panel.png) | ![Tile picker](docs/tile-picker.png) |

![3D preview in the browser](docs/3d-preview.png)

## Settings

Settings are grouped and numbered in DeskThing:

1. **Layout:** what each of the six tiles shows (or tap a tile on the Car Thing).
2. **Look:** theme (Steam Machine / dark / light / auto day-night), text, number and graph sizes, accent colour, amber/red thresholds.
3. **CPU & clock:** GHz or temperature next to CPU %, core bars, model name, 12/24-hour clock, seconds on or off.
4. **Temperature:** Celsius or Fahrenheit.
5. **Network:** totals count from the last boot.
6. **Claude:** which rings, how often to check, and sign-in.
7. **Refresh & preview:** refresh rate and the 3D preview.

## Install

1. Download `sysmon-steamos-vX.Y.Z.zip` from the [latest release](https://github.com/longobongo/deskthing-steamos-system-monitor/releases/latest), or [build it yourself](#build).
2. In DeskThing, go to **Add App** and load the zip.
3. Click **Initialize App**.

It has its own app ID (`sysmon-steamos`), so it installs alongside the original instead of replacing it. Run only one at a time: both use port 8893 for the preview.

## Claude usage tile

The tile can sign in two ways (set under **Claude usage · sign-in**):

- **Claude Code login:** if Claude Code is installed on the PC and signed in with your Claude account, the app reads its saved login (`~/.claude/.credentials.json`). Nothing to paste.
- **claude.ai session key:** in your browser on claude.ai, open DevTools (F12) → Application → Cookies → `https://claude.ai`, and copy the value of `sessionKey`. Treat it like a password. It's stored only in DeskThing's settings on your PC.

Usage is checked every minute by default (30 seconds to 10 minutes in settings).

## Where the readings come from

Nothing extra to install: everything is read from the Linux kernel.

| Reading | Source |
| --- | --- |
| CPU temperature | `k10temp` |
| GPU load, temperature, memory and power | `amdgpu` |
| Fan | `steamdeck_hwmon` |
| Network | `/proc/net/dev` |
| Disks | `/home` and drives mounted under `/run/media` |

## Build

```bash
npm ci
npm test
npm run build   # writes dist/sysmon-steamos-vX.Y.Z.zip and dist/latest.json
```

To release: bump `version` in `deskthing/manifest.json` and `package.json`, then push to `main`. GitHub Actions builds the app and publishes release `vX.Y.Z` with the zip and `latest.json`, which DeskThing uses for its Update button.

## Contributors

- **CutSmokey**: author of the original System Monitor
- **Mohammed Bushnaq** ([@mohdbushnaq](https://github.com/mohdbushnaq)): contributor to the original
- **longobongo** ([@longobongo](https://github.com/longobongo)): maintainer of this SteamOS fork

## License

MIT © CutSmokey, with SteamOS changes © longobongo. The bundled fonts (Inter, Outfit and Plus Jakarta Sans) use the SIL Open Font License. All licences are included in the packaged app.
