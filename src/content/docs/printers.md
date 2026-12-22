---
slug: printers
title: Managing Printers | 3D Print Log Docs
description: Add and manage your 3D printers in 3D Print Log. Track each machine, its prints, and its maintenance history in one place.
navLabel: Printers
group: features
order: 40
mode: how-to
updated: 2026-12-22
related: [prints]
---

## Printers

---

Navigate to the [Printers](/printers) section to manage your list of 3D
printers.

### Printers List

By default, the list shows the **active** printers. Use the **Search** input at
the top to search the **Name, Make, and Model** fields. Clicking
the **Include Inactive** checkbox will add inactive printers to the search
results.

---

### Add a new 3D Printer

From the 3D Printer list, click on the <button mat-raised-button
color="accent">Add New Printer</button> button.

Give the printer a **Name** and pick its **Type**, such as FFF for a filament
printer. Search **Find your printer** to fill in the make, model and specs, or
type the **Make** and **Model** yourself. You can also add a description.

Different printer types have different options. For example, FFF printers will
have a filament diameter and nozzle diameter, while DLP resin printers will have
screen resolutions. Fill out any additional fields as needed.

When ready, click <button mat-raised-button color="primary">Submit</button> to
save your new 3D Printer.

---

### Edit an existing 3D Printer

Click on any row in the list to view and edit an existing 3D Printer.

After making changes, click <button mat-raised-button
color="primary">Submit</button> to update that 3D printer.

---

### Photos {#printer_photos}

Add photos of a printer so you can tell your machines apart at a glance.

On the **Add** or **Edit** printer page, the **Photos** panel sits at the top of
the form. Click **Add Photo** to pick files, or drag them onto the panel. On a
phone, the same button opens the camera. Accepted formats are JPEG, PNG and
WebP, up to 10MB each.

Photos you pick while creating a printer are uploaded when you click
**Submit**, once the printer itself has been saved. If an upload fails, the page
stays open with the printer saved so you can retry without creating a duplicate.

The first photo you add becomes the **default**. To choose a different one,
hover a thumbnail and click its star. Drag the thumbnails to reorder them, and
use the delete button on a thumbnail to remove a photo.

The default photo appears beside the printer's name throughout the app — in the
printer list, the printer picker when logging a print, on a print's details, and
in maintenance and analytics.

**Printer photos are private.** They are never shown on a print's public page,
so sharing a print does not share pictures of your workspace.

You can attach up to **5 photos per printer** on the free plan, or **20** with
[3D Print Log Pro](/settings/subscription).

---

### Loaded Material {#loaded_filament}

Printers can have one or more filament rolls considered "loaded", meaning they
are currently in use by that printer. When adding a new print, the selected
printer's "Loaded Material" will automatically populate in the print's Material
Usage section.

#### Managing Loaded Material

**Automatic Load** - The first time a New Print is saved, that print's Material
Usage will be considered the currently loaded filament for the selected printer.

**Manual Load** - In a printer's **Edit Page**, you can manually load and unload
filament. Simply click **Load Material** to select a new filament, or click
**Unload** to remove a currently loaded filament. These changes are saved when
you click **Submit**. If you leave the loaded material as it was, saving changes
only the other fields, so a roll that a new print or a connected printer loaded
while the page was open stays loaded.

**Automatic Unload** - A roll can only be currently loaded by one Printer at a
time, so if a roll is added to a new printer, it's automatically unloaded from
the old printer.

**Quick Unload** - On the Printer List, click the **...** menu and select the
**Unload Filament** button to remove that printer's currently loaded filament.

#### Material Slots {#slots}

A printer with more than one tool or material slot, such as a tool changer, an
IDEX printer or one with an AMS-style unit, can track which roll is in which
slot. Set **Material slots** on the printer's **Edit Page** to the number of
tools or slots it has, then click **Submit**. Single-tool printers keep the
default of 1.

When you open a printer with more than one slot, **Loaded Materials** lists
every slot in order (T0, T1, T2 and so on, or the names the printer reports).

- Click **Load** on an empty slot, or **Change** on a full one, to pick a roll.
  The change is saved straight away.
- Click **Unload** to empty one slot. **Unload Filament** on the Printer List still empties every slot at once.
- A roll is in one place at a time. Loading a roll that is in another slot, or
  on another printer, moves it, and 3D Print Log tells you where it came from.

Saving a new print doesn't change a multi-slot printer's slots. The slots
already say what is loaded.

#### Material Usage marked "Other" {#other_rows}

When a connection such as the 3D Print Log bridge logs a print but doesn't know
which roll is in a slot, that slot's Material Usage row shows as **Other**, with
its estimate and a note on the color and material the printer reported there.
Either way of fixing it links the row:

- **Load the roll in that slot** while the print is still printing. The newest
  print that is still printing on that printer takes it for its **Other** row
  on that slot. Finished prints are never changed.
- **Pick the roll on the print.** Edit the print, pick the roll for the
  **Other** row, and save. On a printer with more than one slot, the roll is
  then loaded in the slot that row came from, when the print is still printing
  or is the printer's latest print. Editing an older print doesn't change
  what's loaded now.

---

### Connections {#connections}

A connection is a program on your printer, such as the 3D Print Log bridge,
that logs your prints automatically. A printer's **Edit Page** lists its
connections, with:

- **Name and type**, such as "Klipper (Moonraker)", "Bambu Lab (LAN)" or
  "PrusaLink". A printer a paired bridge watches also says **via** that
  bridge, linked to the [Bridges](/docs/printlog-bridge-bridges) screen.
- **Status** — **Online** while the connection checks in, or **Stale** after
  15 minutes without hearing from it, and when it was last seen ("seen 2
  minutes ago"; hover for the exact time). If it stays stale, check that the
  printer and the program are running and online.
- **Details**, folded away until you open them: the printlog-bridge version,
  and the printer's software as the connection last reported it: the firmware
  (such as Klipper or Prusa-Firmware-Buddy) and the software on the printer's
  host (such as Moonraker or PrusaLink), with their versions.
- **A newer version**, when one is out: "printlog-bridge 0.2.0 is available",
  linking to [how to update it](/docs/printlog-bridge#update).
- **Move to another bridge**, when you have more than one bridge. It opens the
  [move](/docs/printlog-bridge-bridges#move) on the Bridges screen.

A filament printer with no connections (or an Anycubic resin printer, such as
the Photon P1 Max) shows **Connect this printer** instead. If a bridge already
runs, connect the printer from [Bridges](/docs/printlog-bridge-bridges), where
the bridge lists the printers it found. Otherwise pick the kind of printer
(Klipper / Moonraker, Bambu Lab, Prusa (PrusaLink), OctoPrint, Elegoo Centauri
Carbon, Duet (RepRapFirmware), FlashForge or Anycubic (LAN mode)) to see the
steps and a config section for [printlog-bridge](/docs/printlog-bridge) with
the printer's number filled in, ready to copy.

To remove a connection, click its <mat-icon inline="true">delete</mat-icon>
button and confirm. The prints it already logged are kept. Only the link to the
connection is removed.

If the bridge logs a Klipper printer that still has the
[Moonraker notifier](/docs/klipper) set up, each print is logged only once, and
a banner suggests removing the notifier section from `moonraker.conf`. Once you
dismiss the banner, it stays dismissed on every device.
[Switch from the notifier](/docs/switch-from-notifier) explains how to remove it.

---

### Delete a Printer {#delete_printer}

To delete a printer, click the **...** menu and select the **Delete** button.
This will display a confirmation dialog, and once accepted the printer and all
associated maintenance entries will be permanently deleted. Only printers with
no prints can be deleted. Either delete the prints first, or change the printer
on the prints to another printer. Otherwise, you can mark the printer as
**inactive** instead.

---

### Average Wattage {#printer-wattage}

Each printer has an optional **Average Wattage (W)** field used to calculate
electricity cost. If left blank, the default wattage from [Settings](/settings)
is used instead.

To find your printer's wattage, check the label on your power supply or your
printer's specifications page. For the most accurate value, use a smart plug or
energy monitor during a typical print.

---
