# Scan 2 Print

Self-service printing with a QR code. Someone scans the QR, picks a file on their phone, and it comes out of your printer. Nothing to install on the phone.

## Install (Windows 10 or 11)

1. Extract the ZIP on the PC that is connected to the printer.
2. Double-click `INSTALL.bat` (once, needs internet). Run it again after every update.
3. Double-click `START.bat`. The dashboard opens at `http://127.0.0.1:8788`.
4. Create the owner account **right away**, with an owner email and a password.
5. In **Printers & Admins**, choose your Windows printer and press **Save**.
6. On the Dashboard, press **Test print**, then print the QR poster.

If Windows Firewall asks, choose **Allow** for private networks. Keep the black window open while you use the app.

**Updating:** close the app, extract the new ZIP over the old folder and keep the `data` folder. Your records, prices and first QR code stay.

## Who can open the dashboard

- **Owner:** only the owner emails built into the app. Both open the same account with the same password. Full control.
- **Admins:** added by the owner and assigned to one or more printers. They see only the jobs, files, sales and QR codes of those printers.
- Everyone else can only use the print page behind a QR code.
- The dashboard opens only on the print PC. For admins on other devices, turn on **Allow sign-in from other devices on the same WiFi** in Printers & Admins.
- Forgot the owner password? Close the app and run `RESET-OWNER.bat` on the print PC.

Anyone who can use the Windows account of the print PC can read the `data` folder or reset the owner password, so lock that PC with a Windows password.

## Several printers

Press **+ Add printer** for Printer #2, #3, #4 and so on. Each has its own QR code, and a scan prints only on that printer. A printer on another PC must first be shared in Windows and added to this PC as a network printer.

## Margins and centering

- **Fill the paper** (default) removes the blank border of the file, then centers the content with the same margin on all sides. The margin is 5 mm and can be changed in Settings. Text is enlarged by up to 45%, and stretched slightly when the file and the paper have different shapes.
- A page with only a little content is centered, but not blown up to fill the sheet.
- Photos fill the frame, so their outer edge may be cut. Scanned documents are never cut.
- **Original layout** keeps the file's own margins. Use it for official forms that must not change size.
- The phone shows a preview made by the same code as the print.

Paper sizes: A4, A5, Letter, Folio (8.5 × 13 in), Legal, A6, 4R, 5R and Custom. The size must exist in the printer's Windows driver. If it does not, the job fails with a message and nothing is printed on the wrong paper.

## Good to know

- **Business** shows peso prices, payments and sales. **Personal** is free and hides prices. Switch any time on the Dashboard.
- **Mobile data:** start the internet tunnel on the Dashboard (needs cloudflared). The free link changes each time, so the QR codes change too. For permanent codes, point your own domain to port **8789**. Never expose port 8788, the dashboard.
- **Glossy and High quality** come from Windows printing preferences. See *Photo and quality presets* in Settings.
- **Word files** need Microsoft Word or LibreOffice on the PC.
- **Sent to printer** means Windows accepted the job. The app cannot see an empty tray or low ink.
- The app does not collect money. You mark jobs as Paid.

## Developers

`npm install`, `npm start`, `npm test`. Environment: `ADMIN_PORT`, `CUSTOMER_PORT`, `S2P_DATA`, `NO_OPEN`.
