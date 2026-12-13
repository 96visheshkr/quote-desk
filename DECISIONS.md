# Quote Desk: what I decided, and what I left out

**The problem.** A buyer sends an RFx for 30 corrugated items to 5 suppliers and gets back an Excel that ignores the template, a PDF with the discount in a footnote, a Word letter, an email in USD, and a one-line email plus a phone photo of last year's rate card. Retyping takes three days; the VP's "what if" takes a fourth. Quote Desk turns that into minutes, and shows the buyer exactly which numbers to trust.

## Decisions

1. **Corrugated packaging as the category.** It has physical specs (ply, size, board weight), so unit problems are real: "₹42/kg for the 5-ply" can only be compared once it is converted to a per-box price using the spec weight. The dataset (30 lines, about ₹4 crore a year, 5 suppliers) is fabricated.
2. **The model reads; code does the maths.** Claude extracts each price *as quoted*, with its basis (per box, per 100, per kg), currency, a verbatim source snippet and two confidences (how legible, how sure the line match is). All conversions run in plain code: per 100 → per box, per kg × spec weight, USD × a buyer-set rate, discounts, freight. Arithmetic stays auditable, and changing an assumption re-prices everything instantly without another AI call.
3. **Every number shows where it came from.** Clicking any cell shows what the supplier wrote, each conversion step, the confidence and the flags. Cells turn amber ("check") when confidence is below 80%, the price fails a plausibility test (₹25–110 per kg of board), it sits more than 20% from the line median, or the unit or currency is unknown.
4. **Missing is never zero.** Lines a supplier did not quote are shown as "not quoted" with the reason, and supplier totals show coverage ("27 of 30 lines"), so a partial quote never looks cheaper than it is.
5. **Quality is a gate, and "no answer" is not a pass.** The RFx co-pilot marks the buyer's must-pass questions (ISO 9001, lot-wise BCT reports). A supplier who did not answer is "unknown", not "cleared". An expired certificate counts as "no".
6. **Assumptions are the buyer's, and they are visible.** The USD rate, the freight estimate for "freight extra" suppliers and conditional discounts (like "2.5% if quarterly POs exceed ₹20 lakh") are switches the buyer controls. Conditional discounts are off by default. Every export carries the assumptions and the audit log.
7. **The analyst cannot make numbers up.** Questions are answered by Claude using two tools: one returns the normalised dataset, the other runs a short JavaScript calculation in a sandboxed Web Worker with a 4-second limit. Each answer shows its working (the code and results) and states how many unchecked values it relied on.
8. **A person stays in charge of the award.** The buyer confirms or corrects any value; every change is time-stamped in the audit log and exported with the comparison.

## Deliberately left out

- **Real email and a supplier portal.** Sending is stubbed, as the brief allows. The point is that suppliers reply however they like.
- **Login, multiple users and a server database.** State lives in the browser for the demo.
- **GST, landed freight by lane and live exchange rates.** These are a simple percentage and a buyer-set rate instead of a guess.
- **Negotiation rounds and award approvals.** These come after a trusted comparison exists.
- **Production key handling.** The GitHub Pages copy takes an API key in the browser for demo use only; production would call the model from a server.

## Where I think the bigger problem is

Extraction is the easy half. The days really go on **chasing suppliers**: "you quoted per 100, confirm per box", "which year's card is 'same as last year'?", "you skipped 3 lines". The next thing I would build is a clarification loop that turns every amber cell into a drafted question to that supplier and folds the answer back into the comparison. After that comes **should-cost**: comparing price per kg of board against the paper index, so the buyer knows not just who is cheapest but whether anyone is fair.
