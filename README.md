# Quote Desk

A prototype for Aerchain's take-home assignment "Kill the Quote Spreadsheet". A buyer drafts an RFx with an AI co-pilot, sends it (stubbed), and Quote Desk reads every supplier reply, whatever its format. It lines the replies up in one comparison with sources and confidence for each value, and answers plain-language questions with real calculations.

See [DECISIONS.md](DECISIONS.md) for what I decided and what I left out.

## The flow

1. **Draft RFx:** chat with the co-pilot. It drafts the scope, line items (from the plant's item master), questionnaire and terms.
2. **Send:** email is stubbed; nothing leaves the page.
3. **Read replies:** each file is parsed in the browser (SheetJS for Excel, pdf.js for PDF, mammoth for Word, plain text for email). Photos go to Claude as images. Claude extracts prices as quoted, with basis, currency, source snippet and confidence. You can also upload your own reply files.
4. **Compare:** code converts everything to INR per unit and flags what needs checking. Click a cell for its source and conversion steps, then confirm or correct it.
5. **Ask:** Claude answers questions using `get_dataset` and `run_js` (sandboxed Web Worker), and shows its working.

## Run it

- **On claude.ai:** the hosted artifact uses Claude through the viewer's claude.ai account. Click "Allow use of Claude" when asked.
- **Anywhere else (GitHub Pages or a local server):** open **AI settings** and paste an Anthropic API key. The key is kept in your browser's local storage and is sent only to `api.anthropic.com`. It is for demos only.
- **Locally:** `python3 -m http.server` in this folder, then open `http://localhost:8000`.

## The fabricated dataset

| Supplier | Format | Ugly edge |
|---|---|---|
| Shree Balaji Packaging | Excel, own layout | Sizes in inches (outer); 3-ply priced per 100 pieces |
| Kaveri Corrugators | PDF on letterhead | 2.5% discount hidden in a footnote, conditional; freight extra |
| Deccan Box Works | Word letter | Prices in paragraphs; quoted 27 of 30 lines; ISO certificate lapsed |
| Pacific Pack Solutions | Email body | Prices in USD; FOB Chennai |
| Ganesh Cartons | One-line email plus a phone photo | "₹42/kg for the 5-ply, 38 for the 3-ply, rest same as last year"; angled photo of last year's card; questionnaire not answered |

`data/` contains the Python scripts that generate the dataset, and `data/truth.json` holds the true prices, used only to check extraction accuracy. The app never reads it.

## Files

- `index.html`, `app.js`: the app (no build step)
- `item_master.json`: the 30 line items with specs and annual volumes
- `samples/`: the five supplier replies (the Excel and Word files are also embedded in `samples/office_files.js` for hosts that cannot serve them)
- `lib/`: SheetJS, mammoth and pdf.js, bundled so the page works without a CDN
