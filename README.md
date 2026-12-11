# Exploration Modules SCECH Lookup

This Oakland Schools Google Apps Script web app serves the School Counselor Update Exploration Modules program for semester 1 of 2026–2027. Participants enter their PIC to see initials for confirmation, eligible College, Career, Military, and overall SCECHs, and the status of all 15 modules in chronological order.

## Set up the Apps Script project

1. Create a standalone project at [script.google.com](https://script.google.com/) with the Oakland Schools account that will deploy the tool. Give that account read access to the Exploration Modules master spreadsheet.
2. Replace the editor's `Code.gs` with this repository's file. Add an **HTML** file named `Index` and paste in `Index.html`.
3. In **Project Settings**, add these **Script properties**.
   - `MASTER_SPREADSHEET_ID` is the ID between `/d/` and `/edit` in the program's master spreadsheet URL.
   - `REGISTRATION_URL` is the full Oakland Schools Event Management link from the Exploration Modules processing directions. Include the query string.
4. In **Project Settings**, turn on **Show “appsscript.json” manifest file in editor**. Replace its contents with this repository's `appsscript.json`. Save and confirm that **Sheets** appears under **Services**. If the Apps Script project uses a standard Google Cloud project, enable the Google Sheets API there.
5. In the Apps Script editor, select `verifyLookupSetup_` and click **Run**. Approve the read-only Sheets scope and check the execution log for confirmation that the `Master` tab contains 15 module columns.
6. Choose **Deploy → New deployment → Web app**. Set **Execute as** to **Me** so the app uses the deploying account's spreadsheet access. Under **Who has access**, choose **Anyone** for PIC-only access without a Google sign-in, if Oakland Schools Workspace settings offer that option.
7. Open the `/exec` URL in a signed-out browser. Use a PIC you have permission to check and compare the initials, category totals, and 15 module statuses with the master spreadsheet. Check that a mistyped PIC produces the lookup help message. When updating the same URL later, edit the existing deployment and select a new version.

## How the lookup works

- The app reads the `Master` tab through the read-only Sheets API. It recognizes the module headers by their date and credit type, such as `9/8/2026 (Career)`. The schedule runs from September 8 through December 14, 2026.
- A checked module counts for 0.5 SCECH in its listed category. Unchecked and blank cells appear as **Not completed**. Category totals and the overall total come from those module statuses.
- PICs match exactly. Significant leading zeros should be stored as text in the sheet. Identical duplicate records for the same participant may match once. Missing or conflicting records get the lookup help message. The participant-facing result contains initials, credits, and module statuses.
- Registration remains available through Friday, December 18, 2026 Eastern time. The page switches to **Registration for SCECHs is closed** at midnight Eastern on December 19. The PIC lookup stays available after registration closes.
- The spreadsheet ID and event link live in Apps Script properties. Keep participant records and configuration values out of repository commits.

Layout, accessibility patterns, and SCECH colors and icons are adapted from the [Batch 1 SCECH Lookup](https://github.com/SCconsultant33/Batch1-SCECH-Lookup-2026-2027).
