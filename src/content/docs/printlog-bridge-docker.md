---
slug: printlog-bridge-docker
title: Run printlog-bridge in Docker | 3D Print Log Docs
description: Run printlog-bridge in Docker on a NAS, home server or Raspberry Pi to log prints from Klipper printers on your network, with Compose and Synology steps.
navLabel: Bridge – Docker (remote mode)
nav: false
group: integrations
order: 44
mode: how-to
updated: 2026-12-22
related: [printlog-bridge, printlog-bridge-install, snapmaker-u1, printlog-bridge-troubleshooting]
---

## Run printlog-bridge in Docker

---

Part of the [Log prints from Klipper](/docs/printlog-bridge) guide.

In remote mode, one [printlog-bridge](/docs/printlog-bridge) container watches your printers over the network: Klipper printers through their Moonraker WebSocket, and the [other printers it supports](/docs/printlog-bridge#printers) over their own local connection. You connect them on the [Bridges](/printers/bridges) screen. That suits a NAS, a home server, or a Raspberry Pi that isn't a printer, and it covers printers you can't install software on, such as the [Snapmaker U1](/docs/snapmaker-u1).

The container connects out to your printers and to 3D Print Log. It opens one port, for a [status page](#status-page) only the host itself can reach, and listens for Bambu Lab printers announcing themselves (UDP 2021). It starts as root only to take over its data folder, then runs as a normal user.

### Install with one command {#quick}

On a Linux computer with Docker, run this as your own user, not root:

```
curl -fsSL https://github.com/HoffmanEngineering/printlog-bridge/releases/latest/download/docker-install.sh | sh
```

It sets the bridge up in `~/printlog-bridge` and starts it, then shows an address and a code. Open the address, sign in and approve the bridge, then [connect your printers](#setup-printers). There's no API key or config file to deal with. Run the same command again to update the bridge.

It doesn't support Docker Desktop (Windows, macOS), WSL, rootless Docker or Podman. For those, or a NAS, [set it up yourself](#setup).

### Install it in Home Assistant {#home-assistant}

On a 64-bit Home Assistant, the bridge runs as an app:

1. Open **Settings > Apps** (formerly Add-ons), then the store, and choose **Repositories** in its menu. Add `https://github.com/HoffmanEngineering/printlog-bridge`.
2. Install **3D Print Log Bridge**.
3. On its **Configuration** tab, add at least one printer, with its **Printer ID**: the number at the end of its page's address in 3D Print Log. Save, then **Start** the app.
4. Open the app's panel or its **Log** tab, scan the QR code and approve the bridge.

More printers can then be connected on the [Bridges](/printers/bridges) screen.

### The image {#image}

The image is `ghcr.io/hoffmanengineering/printlog-bridge`, built for `linux/amd64`, `linux/arm64` and `linux/arm/v7` (32-bit Raspberry Pi OS).

| Tag | What it is |
| --- | --- |
| `edge` | The newest commit on the bridge's `main` branch |
| `latest`, `1.2`, `1.2.3` | Releases |

Use `latest`, the newest release; the examples on this page do. `edge` gets each change as soon as it's merged, before it's released, so use it only to try a fix early.

### The data folder {#data}

Everything the bridge keeps is in one folder on the host, mounted at `/data`:

| Path | What it is |
| --- | --- |
| `/data/printlog-bridge.cfg` | The config. Optional: the bridge writes a starter one |
| `/data/state/device_token`, `/data/state/device_id` | The bridge's device token and its id, once you pair it |
| `/data/state/api_key` | The API key, if you store it with `store-key` |
| `/data/state/outbox.sqlite3`, `/data/state/images/` | Job events and pictures not sent yet |
| `/data/state/printers/`, `/data/state/status.json` | What has been logged, and what `status` shows |
| `/data/state/bridge.log` | The log. `docker logs` shows it too. |
| `/data/state/printlog-bridge-support.zip` | The support bundle `doctor` writes |

The image sets `PRINTLOG_BRIDGE_CONFIG=/data/printlog-bridge.cfg` and `PRINTLOG_BRIDGE_STATE_DIR=/data/state`. Leave `state_dir` out of the config, since it would win over them.

### Set it up {#setup}

#### 1. Make the folder {#setup-folder}

Make a folder for the bridge on the host, such as `/volume1/docker/printlog-bridge` on a Synology NAS or `/mnt/user/appdata/printlog-bridge` on Unraid.



#### 2. Pick the user {#setup-user}

You can usually skip this. The container runs as the user that owns the folder, or as `1000:1000` when root owns it, and makes the folder writable for that user itself. To choose another user, set `PUID` and `PGID` under `environment:`. Over SSH, `id your-user-name` shows the numbers, such as `uid=1026 ... gid=100(users)`. A `user:` line in an older Compose file still works.

#### 3. Create the container {#setup-compose}

A `docker-compose.yml` for the folder above:

```
services:
  printlog-bridge:
    image: ghcr.io/hoffmanengineering/printlog-bridge:latest
    container_name: printlog-bridge
    restart: unless-stopped
    network_mode: host
    environment:
      TZ: America/New_York
    volumes:
      - /volume1/docker/printlog-bridge:/data
```

`network_mode: host` puts the container on the host's network, so the bridge can find the printers on it and list them on the [Bridges](/printers/bridges) screen: printers announce themselves with multicast and broadcast, which Docker's default network doesn't pass on. Docker Desktop (Windows, macOS) can't do this; there, leave the line out and [add printers by address](/docs/printlog-bridge-bridges#by-address). `restart: unless-stopped` brings the bridge back after a crash and after the host restarts. `TZ` is optional: set it to your own time zone (a [tz database name](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones), such as `America/Chicago` or `Europe/London`) so the times in the bridge's log match your clock. Without it they're in UTC. It changes nothing else: `status` and 3D Print Log use UTC either way. Unraid sets it for you.

On a Synology NAS, open **Container Manager**, then **Project**, then **Create**, with the folder as the project's path and this file as its Compose file. If Container Manager isn't installed, install it from **Package Center**. When it asks you to configure the bridge network, keep the default (`172.17.0.1/16`) unless your home network itself uses `172.17.x.x` addresses. The commands below run over SSH, which you turn on in **Control Panel**, then **Terminal & SNMP**.

Without Compose:

```
docker run -d --name printlog-bridge --restart unless-stopped \
  --network host -e TZ=America/New_York \
  -v /volume1/docker/printlog-bridge:/data \
  ghcr.io/hoffmanengineering/printlog-bridge:latest
```

#### 4. Pair it with your account {#connect}

Started for the first time, the container pairs by itself. Its log (`docker logs -f printlog-bridge`, or **Container Manager**, then **Container**, then **printlog-bridge**, then **Log** on a Synology) shows a QR code, an address and a short code, and a new one each time one expires. Scan the QR code with your phone (or open the address and type the code), sign in to 3D Print Log and approve the bridge. The bridge stores its device token in `/data/state/device_token`, readable only by the container's user, and carries on. Set `PRINTLOG_BRIDGE_NAME` on the container to choose the name 3D Print Log shows for the bridge (otherwise `printlog-bridge on <host name>`).

To pair from the command line instead, run `docker compose run --rm printlog-bridge pair` next to the Compose file, or:

```
docker run --rm -it \
  -v /volume1/docker/printlog-bridge:/data \
  ghcr.io/hoffmanengineering/printlog-bridge:latest pair
```

Then restart the container.

The bridge then shows up under **Paired devices** in [Settings](/settings), where you can revoke it. [Signing in](/docs/printlog-bridge#account) says what its token can do and what revoking does.

**With an API key instead.** For a scripted setup, or when pairing says it isn't available, the bridge signs in with a [personal API key](/docs/api#api-keys). A bridge signed in with a key isn't listed on the Bridges screen, so you list its printers in [the config file](#setup-config). Create a key on the [Personal API Keys](/api-keys) page, then give it to the bridge in one of two ways:

- **Store it in the folder**, where only the container's user can read it. Over SSH, run this and paste the key when asked:

  ```
  docker run --rm -it \
    -v /volume1/docker/printlog-bridge:/data \
    ghcr.io/hoffmanengineering/printlog-bridge:latest store-key
  ```

  The key lands in `/data/state/api_key`. The image itself never holds a key.

- **Or set it on the container**, as `PRINTLOG_API_KEY: your-key` under `environment:`. That's simpler, but anyone who can manage containers on the host can read it in the container's settings.

Then restart the container.

#### 5. Connect your printers {#setup-printers}

Open [Bridges](/printers/bridges). The bridge gets its card once it first checks in, and lists the printers it finds under **Found on your network**; **Scan now** checks every address on its networks. Choose **Connect** next to a printer, pick the 3D Print Log printer to log to (or create one), and enter its access code or password if it needs one. The bridge starts watching it within a minute. A printer it doesn't find can be added with **Add by address**. See [Bridges and printers found on your network](/docs/printlog-bridge-bridges), and each printer's guide for what to turn on first.

#### 6. Check it {#setup-check}

On the Bridges screen, each printer you connected is listed under **Printers it logs**, with a check mark, and the printer's Edit Page lists the bridge under [Connections](/docs/printers#connections).

The container shows as healthy once the bridge runs: its health check is `printlog-bridge-health`. For more detail:

```
docker exec printlog-bridge printlog-bridge doctor
docker exec printlog-bridge printlog-bridge status
```

`doctor` checks the config, the device token or key, and every printer, and leaves a support bundle in the folder at `state/printlog-bridge-support.zip`. [Troubleshooting](/docs/printlog-bridge-troubleshooting) explains both commands.

#### Or use the config file {#setup-config}

You don't need a config file: a paired bridge without one writes a starter `printlog-bridge.cfg` in the folder, with an example of each kind of printer, and waits for printers. To list printers there instead of connecting them on the Bridges screen, add a `[printer <name>]` section per printer. For a Klipper printer, `url` is its Moonraker:

```
[printer voron]
printer_id = 41
url = http://192.168.1.50:7125

[printer u1]
printer_id = 42
url = http://192.168.1.51:7125
```

`printer_id` is the printer's number in 3D Print Log, the end of its page's address (`42` in `https://www.3dprintlog.com/printers/42`). Use the printers' IP addresses, and give each printer a fixed one with a DHCP reservation in your router. Names like `voron.local` usually don't resolve inside a container. `docker exec printlog-bridge printlog-bridge discover` lists the printers on your network, with a section for each to start from. Save the file, and the bridge picks it up within a few seconds. The [config reference](/docs/printlog-bridge-install#config) lists every option, and each printer's guide has an example for its type.

### The status page {#status-page}

The bridge serves a small read-only page at `http://127.0.0.1:7180` with what `status` and `doctor` say, and the pairing code while it pairs. Only the computer it runs on can open it. Set `status_page = off` in `[bridge]` to turn it off. Before opening it to your network, read [the bridge's README](https://github.com/HoffmanEngineering/printlog-bridge#readme): anyone who can see the page while the bridge pairs could approve the code first.

### Printers with Moonraker authorization {#moonraker-auth}

Moonraker sees the bridge coming from the Docker host's address. If a printer has `[authorization]` turned on in `moonraker.conf`, either add the host to its `trusted_clients`, or give the bridge Moonraker's API key: for a printer connected on the Bridges screen, choose **API key** in its <mat-icon inline="true">more_vert</mat-icon> menu under **Printers it logs**; for one in the config file, set `moonraker_api_key` in its section.

Moonraker accepts one bridge per printer. Don't also install the bridge on a printer the container watches: the second one waits until the first stops.

### Spool macros in remote mode {#macros}

The [spool macros](/docs/printlog-bridge-spools) work in remote mode too, because the bridge reads the printer's console over the network. Where the printer lets you edit its Klipper config, copy [klipper/printlog.cfg](https://github.com/HoffmanEngineering/printlog-bridge/blob/main/klipper/printlog.cfg) to its config folder, add `[include printlog.cfg]` to `printer.cfg`, and restart Klipper.

### Testing against a development API {#allow-http-on-lan}

`api_url` must use `https`. Plain `http` is only allowed to the computer the bridge runs on (which, inside a container, is the container itself). To test against a development API on another computer on your network, set `allow_http_on_lan = true` in `[bridge]`, or `PRINTLOG_ALLOW_HTTP_ON_LAN=1` on the container, and use that computer's private IP address, such as `http://192.168.1.20:5000`. The API key then travels unencrypted on your network. A public address or a host name is refused either way.

### Update {#update}

If you used the [install command](#quick), run it again. If you made the container yourself, pull the image again and recreate the container. With Compose, that's `docker compose pull` and then `docker compose up -d` in the project's folder. The config and everything in `/data` stay as they are.

You don't have to watch for new versions: when one is out, the printer's Connections in 3D Print Log say so, and so do the bridge's log, `status` and `doctor`. See [Update](/docs/printlog-bridge#update).
