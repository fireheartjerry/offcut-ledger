# Offcut Ledger

Should a workshop open another board? Compare first fit decreasing with the minimum number of equal-length boards needed for one order. The same-scale maps preserve piece IDs. The ledger separates finished work, kerf allowance, short ends and offcuts long enough to consider keeping. No account, network, installation or runtime dependencies.

**Run**: extract all files together, then open index.html in a modern browser. To serve the directory locally instead, run `python3 -m http.server --bind 127.0.0.1 8080` and open http://127.0.0.1:8080/. Test with Node 18+ using `node --test test.cjs`.

## Try an order

Start with the synthetic default: 990 mm stock; 585, 490, 290, 195, 195, 195 mm finished pieces; one 3 mm allowance per part; keep threshold 150 mm.

|Allocation, mm|First fit decreasing|Exact|
|:--|--:|--:|
|Opened|2970|1980|
|Finished|1950|1950|
|Kerf|18|18|
|End at least 150 mm|792|0|
|Short ends|210|12|

The exact layout pairs 585 with two 195s, and 490 with 290 and 195. Each board carries 975 mm of parts, 9 mm of allowance and 6 mm left over. One 990 mm board stays unopened; only 198 mm less length is allocated to short ends plus kerf. Neither number is measured landfill diversion.

* Click **Try 6 mm kerf**. The budget fails: 1950 + 6 × 6 = 1986, exceeding two boards by 6 mm. At 5 mm it fits exactly.
* Compare **Between pieces only** at 6 mm: two boards fit on paper. This convention reserves no final separation. A physical job with a trailing remnant can require more stock.
* **Tight fit** puts three 501 mm pieces on 1000 mm stock. The aggregate lower bound is two, but no two pieces share a board. Open **Check the math**.
* Edit the list and compare again. Export the per-board allocation as CSV, or print both plans.

## Model and verification

Use 1–16 pieces, comma- or newline-separated (up to 1000 input characters). Lengths and keep threshold: positive whole millimetres through 1,000,000. Kerf: 0–100 whole millimetres. A part must fit the stock with the selected allowance. Bad input clears the previous result. The threshold changes classification, not the optimizer.

For a kerf k each part has weight length + k. Capacity is stock length, or stock length + k for the between-only mode. First fit decreasing considers longest pieces first and takes the first available board with room. The exact algorithm tries each possible last item of every subset, storing the smallest pair (board count, last-board fill), ordered first by count then fill. Appending an item preserves that ordering: for equal board counts less fill can only help; a plan one board ahead that overflows can at worst tie the other on count, with a fresh board holding just the new item. Ordering parts by board can reproduce any feasible packing or improve its count, so minimizing over orders suffices. Predecessors reconstruct the assignment. Cost per solve: O(n · 2^n) time and O(2^n) memory. Binary search finds the greatest supported integer kerf preserving the board budget, allowing re-packing.

Every board is checked for capacity and every part for unique assignment, then the four allocations are checked against opened stock. Independent exhaustive partition enumeration tests 480 seeded small cases, including the kerf boundary and input order reversal. Tests also cover errors, classifications, CSV and the 16-part limit.

This is a planning estimate for identical, defect-free stock. It does not model end trim, tolerances, grain, defects, workholding or boards already in the scrap bin. It minimizes opened boards, not scrap mass, cost or downstream reuse. Confirm shop constraints separately.

OpenAI assistance was used for design, implementation, tests and documentation. The planner itself uses deterministic JavaScript, not an AI service.

## Command-line interface

The optional terminal interface in plan.cjs calls the same engine as the browser. Node 18+; no install or server. Views: compare, first, exact, ledger, limits, csv. Options: --stock, --kerf, --mode (per or between), --keep, --cuts. Omitted inputs use the synthetic example. The textual strips are approximate; use printed lengths for exact accounting. "First fit" in the ledger refers to the decreasing-order baseline.

    node plan.cjs compare
    node plan.cjs ledger --keep 800
    node plan.cjs limits --kerf 5
    node plan.cjs exact --kerf 6 --mode between
    node plan.cjs compare --stock 1000 --kerf 2 --cuts 501,501,501
    node plan.cjs csv > plan.csv

Unknown, repeated or invalid arguments fail with exit code 1. Do not supply confidential job data on a command line if your shell logs command history.
