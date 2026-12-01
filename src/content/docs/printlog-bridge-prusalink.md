---
slug: printlog-bridge-prusalink
title: Log Prusa Prints with printlog-bridge (PrusaLink) | 3D Print Log Docs
description: Log every print from a Prusa MK4, MK3.5, Core One, MINI or XL to 3D Print Log over PrusaLink with printlog-bridge, with the slicer's estimate per tool.
navLabel: Bridge – Prusa (PrusaLink)
nav: false
group: integrations
order: 46
mode: how-to
updated: 2026-12-01
aliases: [printlog-bridge/prusalink]
related: [printlog-bridge, printlog-bridge-docker, printlog-bridge-troubleshooting, printlog-bridge-privacy]
---

## Prusa Printers (PrusaLink)

---

Part of the [printlog-bridge](/docs/printlog-bridge) guide.

[printlog-bridge](/docs/printlog-bridge) can watch a Prusa printer through PrusaLink, the local web API built into its firmware. It logs each print with its outcome and times, the slicer's estimated filament per tool, the file's thumbnail, the slicer settings and the printer model. It only ever reads from the printer: it never starts, pauses or stops anything, and never uploads or deletes a file. You don't need Klipper or Moonraker, and Prusa Connect can stay on.

A Prusa printer has no computer of its own to run the bridge on, so the bridge runs [in Docker](/docs/printlog-bridge-docker) on another computer on the same network: a NAS, a home server or a Raspberry Pi.

<doc-callout kind="warning" heading="New, and not yet checked on a real printer">
  <p>
    The PrusaLink adapter is built from Prusa's published PrusaLink API and
    firmware sources, and tested against files from PrusaSlicer. It hasn't been
    checked against a real printer yet. If something looks wrong, set
    <code>trace = true</code> and send a report, as
    <a routerLink="/docs/printlog-bridge-troubleshooting">troubleshooting</a>
    explains.
  </p>
</doc-callout>

### Before you start {#before}

- An MK4 or MK4S, MK3.5 or MK3.9, Core One, MINI or MINI+, or XL, on the same network as the computer the bridge runs on.
- Current firmware: 6.x is recommended. The bridge needs PrusaLink's v1 API and says so when the firmware is too old.
- printlog-bridge 0.2.0 or newer, [in Docker](/docs/printlog-bridge-docker) with host networking (`network_mode: host`) and paired with your account, so it can find the printer.

### Set it up {#setup}

#### 1. Turn on PrusaLink {#prusalink}

On the printer, open **Settings** > **Network** > **PrusaLink** (the menu can differ a little between models). Turn PrusaLink on if it's off, and note the **password** shown there. Older MINI firmware shows an **API key** instead.

Give the printer a fixed IP address with a DHCP reservation in your router, so the bridge keeps finding it. Its current address is under **Settings** > **Network**.

#### 2. Connect it on the Bridges screen {#connect}

Open [Bridges](/printers/bridges). The bridge looks for PrusaLink printers every few minutes and lists the printer on its card under **Found on your network**.

1. Choose **Connect** next to the printer.
2. Pick the 3D Print Log printer to log its prints to, or choose **New printer** to create one.
3. Enter the **password** from step 1 (or the API key, on an older MINI). The user name is needed only when it isn't `maker`. It's encrypted in your browser to that bridge's key, so only the bridge can read it. The first time, compare the key with the bridge's, as [Access codes and passwords](/docs/printlog-bridge-bridges#credentials) explains.

The bridge starts watching the printer within a minute.

##### Not listed? Add it by address {#address}

A printer can take a few minutes to show up. If it still isn't listed (it's on another network, or the bridge runs in Docker Desktop), choose **Add by address**, pick **Prusa (PrusaLink)** and enter the printer's IP address. Then pick the printer and enter the password as above.

#### 3. Check it {#check}

On the Bridges screen, the printer moves to **Printers it logs**, with a check mark. If the password is missing or the printer refused it, the row says so instead, with a **Credentials** button to enter it again. Once the bridge is connected, the printer's Edit Page lists it under [Connections](/docs/printers#connections) as **PrusaLink**, with the firmware and PrusaLink versions.

For more detail, run `doctor`:

```
docker exec printlog-bridge printlog-bridge doctor
```

It lists the printer as `App printer` and a number, and says whether the bridge watches it or what's wrong.

#### Or use the config file {#config}

Instead of the Bridges screen, you can add the printer to the bridge's config file, `printlog-bridge.cfg`:

```
[printer mk4s]
adapter = prusalink
printer_id = 45
host = 192.168.1.60
password = the-password-the-printer-shows
```

`printer_id` is the printer's number in 3D Print Log, the end of its page's address (`45` in `https://www.3dprintlog.com/printers/45`), `host` its address, and `password` the one from step 1. For an older MINI, use `api_key = ...` in place of `password`. Save the file, and the bridge picks it up within a few seconds.

**Keep this config where nothing serves it**, never in Klipper's config folder, as for any password. The bridge treats `password` and `api_key` like keys: it never logs, traces or bundles them, and `doctor` warns when they're in a folder Moonraker serves.

### What gets logged {#what-it-logs}

- **When a print starts.** Its start time comes from the printer's own print time, so it's right even if the bridge noticed late.
- **When it ends**: completed, canceled (stopped on the printer), or failed (an error, with the printer's message in the print's notes).
- **The slicer's estimated grams per tool**, scaled by how far an unfinished print got. The printer doesn't measure what it feeds, so these are **marked as estimates** in 3D Print Log: the print shows them with a `*`, and the accuracy stats leave them out.
- **The file's thumbnail, the slicer settings and the printer model.**

On an XL, each tool is its own slot: T1 is slot 0, through T5 as slot 4. With an MMU3, each filament is its own slot: filament 1 is slot 0, and so on. Set the printer's slot count in 3D Print Log to match.

#### Which files work best {#files}

The estimates, thumbnail and settings come from the job's file.

- **`.bgcode`** (PrusaSlicer's default for these printers) is best: the bridge reads only its first few hundred kilobytes.
- **A plain `.gcode`** keeps its estimates at the end, so the bridge reads the whole file while it prints, up to 64 MB. A larger one is logged without filament usage.

### Options {#options}

| Option | Default | What it does |
| --- | --- | --- |
| `poll_interval` | `5` | Seconds between status checks while a print is under way |
| `idle_poll_interval` | `30` | Seconds between status checks between prints |
| `files` | `true` | `false` never reads the job's file: prints are logged with outcome and times, but no filament usage, thumbnail or settings |
| `username` | `maker` | PrusaLink's user name |
| `port` | `80` | PrusaLink's port |

### Limits {#limits}

- **A print that starts and ends while the bridge is down is missed.** PrusaLink keeps no job history. One that ends while the bridge is down is logged when it's back, since a finished or stopped print stays on the printer's screen until someone dismisses it.
- **A print canceled at the printer's "wrong filament?" question**, before it prints anything, isn't logged.
- **No camera snapshots.** Prusa's camera is only reachable through Prusa Connect.
- **PrusaLink is plain HTTP on your network.** The password login (HTTP Digest) keeps the password itself off the wire; an API key is sent as it is.
