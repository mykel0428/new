# Scan 2 Print

Self-service printing gamit ang QR code. I-scan ng magpapaprint ang QR, pipili ng file sa phone, at lalabas sa printer ng PC mo. Walang app na kailangan sa phone.

## Install (Windows 10 o 11)

1. Sa GitHub: **Code > Download ZIP**, tapos i-extract sa PC na nakakabit sa printer.
2. I-double click ang `INSTALL.bat` (isang beses lang, kailangan ng internet).
3. I-double click ang `START.bat`. Bubukas ang dashboard sa `http://127.0.0.1:8788`.
4. Piliin ang **Business** o **Personal**, tapos ang printer sa Printer Settings. I-Save.
5. Pindutin ang **Test print**, tapos i-print ang QR poster.

Kapag nagtanong ang Windows Firewall, piliin ang **Allow** sa Private networks. Huwag isara ang itim na window habang gumagamit.

## Business o Personal

| | Business | Personal |
|---|---|---|
| Presyo sa phone (₱) | Meron | Wala |
| Paid / Unpaid / Libre | Meron | Wala |
| Report | Benta at pages | Pages lang |

Pwedeng magpalit kahit kailan sa Dashboard. Hindi nababago ang mga lumang record.

## Mga dapat malaman

- **Mobile data:** Start internet tunnel sa Dashboard (kailangan ng cloudflared). Nagbabago ang libreng link tuwing bubuksan. Para sa permanenteng QR, kailangan ng sariling domain na nakaturo sa port **8789**. Huwag ilabas sa internet ang port 8788; iyon ang admin.
- **Glossy, High quality, 4R, 5R, Custom:** galing ang mga ito sa printing preferences ng Windows. Mag-add ng pangalawang kopya ng printer sa Windows, i-set ang preferences nito, at ituro sa *Photo at quality presets*.
- **Word files:** kailangan ng Microsoft Word o LibreOffice sa PC.
- **Sent to printer** ay ibig sabihing natanggap ng Windows ang job. Hindi nito nakikita kung naubusan ng papel o tinta.
- Hindi naniningil ang app. Ikaw ang magmamarka ng Paid.
- Nasa folder na `data` ang lahat ng record. Gamitin ang **Backup** bago lumipat ng PC.

## Para sa developer

`npm install`, `npm start`, `npm test`. Env: `ADMIN_PORT`, `CUSTOMER_PORT`, `S2P_DATA`, `NO_OPEN`.
