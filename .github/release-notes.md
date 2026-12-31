## System Monitor (SteamOS) 1.0.0

A live Steam Machine dashboard for the Spotify Car Thing running DeskThing. This is a SteamOS fork of [System Monitor](https://github.com/mohdbushnaq/deskthing-system-monitor) by CutSmokey.

### What's different from the original
- **Real SteamOS readings:** AMD GPU load, temperature and memory, CPU temperature and clock, system fan, network and disks. Nothing extra to install.
- **Steam Machine theme**, alongside dark, light and auto.
- **SD cards and USB drives** appear in the tile picker as soon as they are plugged in.
- **Its own app ID**, so it doesn't replace the original.

### Good to know
- CPU power shows "—", because SteamOS doesn't let apps read it.
- Network totals count from the last boot.

### Install
Download the zip below, then in DeskThing go to **Add App**, load it and click **Initialize App**. If the original System Monitor is installed, turn it off first: both use port 8893 for the preview.
