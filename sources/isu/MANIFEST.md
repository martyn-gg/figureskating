# sources/isu/ — International Skating Union

Downloaded 30/08/2026. All public, all from <https://www.isu.org/figure-skating-rules/>,
which lists them in plain HTML — no accordion, no member login. See `sources/README.md`
for the standing rule: read, never reproduced.

**Why the ISU and not British Ice Skating.** Skills 1–8 contain no spins at all, and BIS's
own singles technical documents sit behind an accordion that does not render to a fetch.
The ISU handbook is what actually defines a spin, and BIS's National Test Structure says so
itself — it requires being "read in conjunction with ISU Special Regulations and Technical
Rules and ISU Communications".

## Held

| File | What it is | Used for |
|---|---|---|
| `TP-HandbookSingles-26-27-15-July-2026-…pdf` | Technical Panel Handbook, Single Skating 2026-27, published 15/07/2026 | **The three basic spin positions**, the three-revolution minimum, the two-revolutions-in-a-position minimum. Read 30/08/2026; `tools/spin.mjs` tests the rig against it |
| `2026-FS---Pair-Sports-Rules-FINAL-20260513-…pdf` | ISU Sports Rules, Single & Pair Skating 2026-27, in force 12/06/2026 | The formal definitions the handbook rests on. Not yet read |
| `Handbook-for-Referees-and-Judges-2026-27-…pdf` | Referees & Judges, Single and Pair 2026-27 | Not yet read |
| `Handbook-for-Referees-and-Judges-2025-26-…pdf` | The season before | Kept for diffing, as the two Skills generations are |
| `Handbook-Ice-Dance-Technical-Panel-2026-27-…pdf` | Ice Dance Technical Panel 2026-27 | For the dance half. Not yet read |
| `Handbook-for-Judges-and-Referees---2026-27-…pdf` | Ice Dance judges | Not yet read |
| `IDTC-2026-27-Q-A-Clarification-…pdf` | Ice Dance Q&A | Not yet read |
| `SP-New-RTD-guidelines-…pdf`, `SP-Thinking-words…pdf`, `SPComponentCharts…pdf`, `Componentschart…pdf`, `SPWhoisresponsibleforDeductions…pdf` | Components and deductions material | **Probably out of scope.** `docs/gaps-competition.md` rules levels and features out: this is a field guide to what an element *is*, and a level is a judging outcome |

The duplicates with a `(1)` suffix were removed on 18/12/2026 after a byte-for-byte check.

## What is quoted from these, and what is not

The three basic-position definitions are **structural facts stated in a governing body's
public rulebook**, and `tools/spin.mjs` encodes them as three one-line predicates over the
rig with the wording quoted in its header so a reader can check the encoding against the
source. Nothing else is reproduced: element pages carry shape and purpose in our words, as
`docs/style.md` requires, and link out for the rest.

## Still wanted

- **The BIS National test (Technical & Components) syllabus**, levels 1–8. `sources/bis/`
  now holds `National Test Structure 3.7.23 V3.pdf`, which carries the per-level spin
  requirements — this is the second ladder `docs/gaps-competition.md` said the guide did
  not know existed. **Read it before writing any spin page.**
- Whatever BIS publishes on well-balanced programme requirements per category.

## 18/12/2026 — added since, and what reads them

| File | What it is | Read by |
|---|---|---|
| `2786-SinglesPairs-SOV-Update-260602-…pdf` (and `_with_notes`) | Singles & pairs scale of values 2026/27 | `watching/singles/`, `watching/pairs/` |
| `ISU_2788-SP-Levels-and-GOE-…pdf` | Singles & pairs levels and GOE 2026/27 | the same |
| `2770-SP-Novice-Guidelines-…pdf` | Novice singles & pairs 2026/27 | the variety bonus on the National 4 to 6 pages |
| `2779`, `2784`, `2776`, `2787`, `2792` | Synchro: programme content, Synchro9, scale of values, difficulty groups, GOE | the Synchro tab and `watching/synchro/` |
| `2026-SYS-Sports-Rules-…pdf` | ISU Sports Rules, Synchronized Skating 2026 | Not yet read; the element definitions were taken from the US rulebook's rule 9130, which follows them |
| `SyS-Tech-Handbook-2026-2027-May-27-…pdf` | Synchro technical panel handbook | Not yet read |
| `ISU_2795`, `ISU_2797`, `ISU_2798`, `ISU_2803` | Ice dance: requirements, levels, marking guides, scale of values | the ice dance pages and `watching/ice-dance/` |
| `ISU_2794-ID-Novice-Guidelines-…pdf` | Ice dance novice 2026/27, updated 09/11/2026 | Not yet read |
| `2804-Readmission-Neutral-Athletes-…pdf` | Not ice dance: an ISU Council decision. The ice dance handbook calls the scale of values 2804 by mistake; it is 2803 | Nothing |
