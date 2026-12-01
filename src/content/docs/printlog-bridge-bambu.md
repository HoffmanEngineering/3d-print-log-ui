---
slug: printlog-bridge-bambu
title: Log Bambu Lab Prints with printlog-bridge (LAN) | 3D Print Log Docs
description: Log every Bambu Lab X1, P1, A1 and H2 print to 3D Print Log over the printer's LAN connection with printlog-bridge, with the slicer's grams per AMS tray.
navLabel: Bridge – Bambu Lab
nav: false
group: integrations
order: 46
mode: how-to
updated: 2026-12-01
aliases: [printlog-bridge/bambu]
related: [printlog-bridge, printlog-bridge-docker, printlog-bridge-troubleshooting, printlog-bridge-privacy]
---

## Bambu Lab Printers

---

Part of the [printlog-bridge](/docs/printlog-bridge) guide.

[printlog-bridge](/docs/printlog-bridge) can watch a Bambu Lab X1, P1, A1 or H2 the way Bambu Studio does in LAN mode: it reads the printer's status from its own MQTT server and the job's 3MF file from its FTPS server, both on your network. It logs each print with its outcome and times, the slicer's grams per AMS tray, the plate's thumbnail and the slicer settings. It never sends the printer a command and never writes a file to it.

A Bambu printer can't run the bridge itself, so the bridge runs [in Docker](/docs/printlog-bridge-docker) on another computer on the same network: a NAS, a home server or a Raspberry Pi.

### Before you start {#before}

- An X1, P1, A1 or H2 on the same network as the computer the bridge runs on.
- printlog-bridge 0.2.0 or newer, [in Docker](/docs/printlog-bridge-docker) with host networking (`network_mode: host`) and paired with your account. The bridge finds a Bambu printer by hearing it announce itself, which needs the host's network.
- **LAN Only Mode turns off Bambu Handy and cloud printing.** Bambu Studio keeps working in LAN mode, and so does printing from the printer's screen or SD card.

### Set it up {#setup}

#### 1. Turn on LAN Only Mode and Developer Mode {#developer-mode}

Since Bambu's "Authorization Control" firmware, other software needs both to read the printer's status and files. On the printer:

| Printer | Where |
| --- | --- |
| X1, H2, P2S | **Settings** > **LAN Only** > **LAN Only Mode**, then **Developer Mode** (read the notice and confirm) |
| P1 | **Settings** > **WLAN** > **LAN Only Mode** > **Yes**, then scroll down to **Developer Mode** > **Enable** |
| A1, A1 mini | **Settings**, on the third page: **LAN Only Mode**, then **Developer Mode** |

Note the **access code** shown on that page.

Give the printer a fixed IP address with a DHCP reservation in your router, so the bridge keeps finding it.

#### 2. Connect it on the Bridges screen {#connect}

Open [Bridges](/printers/bridges). The bridge hears the printer announce itself and lists it on its card under **Found on your network**, with its serial, usually within moments.

1. Choose **Connect** next to the printer.
2. Pick the 3D Print Log printer to log its prints to, or choose **New printer** to create one.
3. Enter the **access code** from step 1. It's encrypted in your browser to that bridge's key, so only the bridge can read it. The first time, compare the key with the bridge's, as [Access codes and passwords](/docs/printlog-bridge-bridges#credentials) explains.

The bridge starts watching the printer within a minute.

##### Not listed? Add it by address {#serial}

A Bambu printer is found only when it announces itself, so a bridge in Docker Desktop, without host networking or on another network won't list it. Choose **Add by address** on the bridge's card, pick **Bambu Lab**, and enter the printer's IP address and its **serial number**, which is on the printer's sticker and in Bambu Studio's device list. Then pick the printer and enter the access code as above.

#### 3. Check it {#check}

On the Bridges screen, the printer moves to **Printers it logs**, with a check mark. If the access code is missing or the printer refused it, the row says so instead, with an **Access code** button to enter it again. Once the bridge is connected, the printer's Edit Page lists it under [Connections](/docs/printers#connections) as **Bambu Lab (LAN)**, with the printer's firmware version.

For more detail, run `doctor`:

```
docker exec printlog-bridge printlog-bridge doctor
```

It lists the printer as `App printer` and a number, and says whether the bridge watches it or what's wrong, such as a refused access code.

#### Or use the config file {#config}

Instead of the Bridges screen, you can add the printer to the bridge's config file, `printlog-bridge.cfg`:

```
[printer x1c]
adapter = bambu
printer_id = 44
host = 192.168.1.50
serial = 01S00C123456789
access_code = 12345678
```

`printer_id` is the printer's number in 3D Print Log, the end of its page's address (`44` in `https://www.3dprintlog.com/printers/44`), `host` its address, and `access_code` the code from step 1. For the `serial`, run `docker exec printlog-bridge printlog-bridge discover`: it lists the Bambu printers that announce themselves on your network, with a section for each to start from. Save the file, and the bridge picks it up within a few seconds.

**Keep this config where nothing serves it**, never in Klipper's config folder: the access code lets anyone on your network control the printer. The bridge treats it like a key. It never logs, traces or bundles it, and `doctor` warns when it's in a folder Moonraker serves.

### What gets logged {#what-it-logs}

- **When a print starts printing**, after the printer has heated and leveled. Its start time is the printer's, so the preparation counts.
- **When it ends**: completed, canceled (from the screen or the slicer), or failed, with the printer's error code (such as `0700-8011`) in the print's notes.
- **The slicer's grams per AMS tray**, from the job's 3MF, scaled by how far a canceled or failed print got. The printer doesn't measure what it feeds, so these are **marked as estimates** in 3D Print Log: the print shows them with a `*`, and the accuracy stats leave them out.
- **The plate's thumbnail and the slicer settings.**
- **AMS RFID tags.** A Bambu spool's tag, material and color are read from the AMS, and a spool with that tag in 3D Print Log is assigned to its tray.

#### Slot numbers {#slots}

Each filament is logged on its tray's slot, numbered as Bambu Studio shows them:

| Slot | Spool |
| --- | --- |
| 0 | The external spool |
| 1–4 | First AMS, trays A1–A4 |
| 5–8 | Second AMS, trays B1–B4 (and so on, up to 16) |
| 17–24 | AMS HT units |
| 25 | The H2D's second external spool |

A printer without an AMS has one slot. Set the printer's slot count in 3D Print Log to match, so you can load a spool in each.

### Options {#options}

| Option | Default | What it does |
| --- | --- | --- |
| `ftps` | `true` | `false` never reads the job's 3MF: prints are logged with outcome and times, but no filament usage, thumbnail or settings. |
| `tls_fingerprint` | | Pin the printer's certificate yourself (see below). |

### Limits {#limits}

- **A print that starts and ends while the bridge is down is missed.** The printer keeps no job history. One that ends while the bridge is down is logged when it's back, from what the printer still shows.
- **Without the 3MF there's no filament usage**: with `ftps = false`, with Developer Mode off, or when the printer no longer has the file.
- **The certificate is trusted the first time.** The printer's certificate is issued by Bambu, not by a public authority. The bridge remembers the one it sees first and refuses a different one; set `tls_fingerprint` to pin it yourself or to accept a new one. The bridge's own [privacy document](https://github.com/HoffmanEngineering/printlog-bridge/blob/main/docs/privacy.md) lists every connection it makes to the printer.
- No camera snapshots or timelapses yet.
