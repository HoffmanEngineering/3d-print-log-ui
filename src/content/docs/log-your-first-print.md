---
slug: log-your-first-print
title: Log Your First Print | 3D Print Log Docs
description: A step-by-step walkthrough of logging your first 3D print: add a printer, add a material, then record the print with its photos and filament usage.
navLabel: Log your first print
group: start
order: 5
mode: tutorial
updated: 2026-12-22
related:
  - prints
  - materials
  - printers
---

## Log Your First Print

---

This walkthrough takes a brand-new, empty account and ends with one print
recorded in it. It is one path, start to finish — every screen has more options
than the ones used here, and none of them matter yet. Follow it in order and
you will be done in about five minutes.

A new account opens on a short welcome that covers the same first steps. Follow
that, or click **Skip setup** and use this page.

You need a 3D Print Log account and one print you have already run on your
printer. Have the sliced file's estimates to hand if you have them; if you do
not, you can type in what you remember and correct it later.

---

### Step 1: Add your printer

A print belongs to a printer, so the printer comes first.

Open **Printers** from the navigation, choose **Printers** in the menu, and click
**Add New Printer**. Give it a
**Name** — whatever you call it out loud is the right answer, because this is
the name you will pick from every time you log a print. Search
**Find your printer** to fill in the make, model and specs, or type the **Make**
and **Model** yourself; the form needs both.

Everything else on this form is optional. Click **Submit**.

---

### Step 2: Add the material you printed with

Open **Materials** and click **Add New Material**.

Three fields carry the weight here:

- **Name** — how you will recognize this roll in a list. If you own several
  rolls that look alike, number them: `Hatchbox Black 1`.
- **Material Type** — PLA, PETG, and so on. Picking a known type fills in the
  density for you, which is what converts between length and weight.
- **Initial Nominal Weight (g)** — how much filament the roll held when it was
  new. A 1&nbsp;kg roll is `1000`.

Click **Submit**. That third field is the one that makes the remaining-material tracking
work: from here on, every print you log subtracts from it.

If the roll you are using is already partly spent, log the print first and
correct the amount afterwards — [Material fields](/docs/materials-reference#add-adjustments)
covers how.

---

### Step 3: Log the print

Open **Prints** and click **Add New Print**. Your first print opens in a short
form with only the main fields. **Show all fields** brings up the rest, such as
notes, estimates and the project, whenever you want them.

Fill in the top of the form:

1. **Title** — what you printed.
2. **Printer** — the one from Step 1.
3. **Start Date** — when you printed it. It defaults to now.
4. **Actual Print Time** — how long it took. Your slicer's estimate is close
   enough.

<doc-figure
  name="first-print-form"
  alt="The short first-print form, with the four fields above marked one to four: Title at the top, then Printer, Start Date and Actual Print Time. Below them are the filament section, Status, and a Show all fields button"
  caption="The four fields this step fills in, on the short first-print form."
>
  <doc-marker x="7" y="15.3" label="Title"></doc-marker>
  <doc-marker x="7" y="24.6" label="Printer"></doc-marker>
  <doc-marker x="7" y="33.8" label="Start Date"></doc-marker>
  <doc-marker x="7" y="43.1" label="Actual Print Time"></doc-marker>
</doc-figure>

Material is not a single field, because one print can use several. Below the
print time, in the **Filament Usage** section, click **Add New Filament Record**.
That adds a row; in it, click **Select Filament** and pick the roll from Step 2.
Then enter **Actual Filament Used (g)** — again from your slicer. That number is what
gets subtracted from the roll.

The section is named after whatever the printer you chose uses (until you choose
one, it says *Material*), so if you added
a resin printer in Step 1 it reads *Resin Usage* and *Select Resin*. The steps
are the same.

Set **Status** to how it turned out, such as **Success**, and click **Submit**.

---

### Step 4: Add a photo

Open the print you just saved, click **Edit**, then **Upload Picture**, and add a
photo of the finished part. Next time you can add it before you submit: the
button is on the new print form too.

This is the step people skip and later wish they had not. A print list without
photos is a spreadsheet; with them it is a record of what you have actually
made, and it is the fastest way to find a print again months later.

---

### Step 5: See what you built

Go back to **Prints**. Your print is in the list, with its photo, its printer
and its material.

<doc-figure
  name="print-list"
  alt="The print list, each row showing a photo, the printer and the material used"
></doc-figure>

Now open **Materials**. The roll you added in Step 2 shows less filament
remaining than it did — the grams you entered in Step 3 came off it
automatically. Nothing asked you to do that bookkeeping, and nothing will.

That is the whole loop. Log prints as you make them and the inventory, the
costs and the printer history keep themselves.

---

### Where to go next

- [Prints](/docs/prints) — everything the print form can record, including
  settings, ratings, and multi-material prints.
- [Material fields](/docs/materials-reference#add-general) — every field on a
  material and what it changes.
- [Printers](/docs/printers) — maintenance logs, loaded materials, and printer
  statistics.
- [Send prints from your slicer](/docs/slic3r-uploader) — stop typing print
  details in by hand.
