# U.S. Figure Skating — sources

Hub page: <https://usfigureskating.org/sports/2025/8/9/rulebook-bylaws.aspx>

The most openly published of the three. Direct PDF links, no login seen.

## Core

| ✓ | Document | URL | Why |
|---|---|---|---|
| ☐ | Moves in the Field, Pre-Preliminary – Senior | https://www.usfigureskating.org/sites/default/files/media-files/Moves%20in%20the%20Field%20Pre-Preliminary%20-%20Senior.pdf | The element-by-element requirements. This is the one that maps onto our elements collection |
| ☐ | Singles Test Requirements 2026-27 | https://usfigureskating.org/documents/2026/5/27/Singles_Test_Requirements_2026-27.pdf | The free skating ladder alongside Moves |
| ☐ | 2026-27 Rulebook | https://usfigureskating.org/documents/2026/8/13/2026-27_Rulebook.pdf | Definitions and the authoritative wording. Large — worth having anyway |

## Later, when the guide extends past singles

| ✓ | Document | URL |
|---|---|---|
| ☑ 23/12/2026 | Pairs Test Requirements 2026-27 | https://usfigureskating.org/documents/2026/5/27/Pair_Test_Requirements_2026-27.pdf |
| ☑ 23/12/2026 | Partnered Free Dance Test Requirements 2026-27 | https://usfigureskating.org/documents/2026/5/27/Partnered_Free_Dance_Test_Requirements_2026-27.pdf |
| ☑ 23/12/2026 | Solo Free Dance Test Requirements 2026-27 | https://usfigureskating.org/documents/2026/6/18/Solo_Free_Dance_Test_Requirements_2026-27.pdf |

## Learn to Skate USA — the floor below everything else, added 06/09/2026

The guide had no element below an edge: everything in it started from a curve already
established, and `notCovered` said so nine times over in the words *the step wide and the
push back*. **Learn to Skate USA is the anchor for the basics** — chosen over Skate UK
because BIS publishes its Fundamentals curriculum as a **paid booklet** in the merch shop
(*Skate UK Fundamental Skills Booklet*, Fundamental Certificates Phases 1–8) rather than
as a free PDF, while Learn to Skate USA's is public.

| ✓ | Document | URL | Why |
|---|---|---|---|
| ☐ | Basic 1–6 skill sheet | https://cdn1.sportngin.com/attachments/document/6263-2523945/new_Basic_1-6_skill_sheet.pdf | The per-level skill list. What the basics elements are built from |
| ☐ | Basic Skills report card | https://www.skatelouisville.org/assets/docs/coaches/ReportCard-BasicSkills.pdf | A second, independent copy of the same six levels — used to corroborate |
| ☐ | Snowplow Sam skill sheet | https://cdn1.sportngin.com/attachments/document/53d1-2523943/Snow_plow_skill_sheet.pdf | The tier below Basic 1, ages 3–5. Below the guide's floor; held for reference only |
| ☐ | Adult 1–6 skill sheet | https://cdn3.sportngin.com/attachments/document/c558-2523947/new_adult_1-6_skill_sheet.pdf | The adult ladder over the same ground. Worth diffing against Basic 1–6 |

**Both copies of Basic 1–6 were read on 06/09/2026 and agree**, level by level and skill by
skill. Neither carries a revision date or version marking — the same problem the BIS Skills
documents have, and the same answer: tell the generations apart by **structure**, not by a
date. Basic Skills is currently **six levels**; learntoskateusa.com's own Basic Skills page
says "a six level progressive curriculum". An older Basic 1–8 structure is still all over
club websites and is **not** current — treat any eight-level Basic list as legacy, the same
way the NISA Field Moves manuals are.

**The URLs above are club copies on content-delivery hosts, not learntoskateusa.com.** The
official media path (`learntoskateusa.com/media/1159/curriculum_basicskills.pdf`) 404s, and
the detailed curriculum appears to sit behind the member portal. So these are held as
*corroborated secondary copies*, and that is a weaker provenance than the BIS Skills PDFs.
Worth one attempt at the member portal before the basics pages come off `verified: false`.

**The organisation is Learn to Skate USA, which is U.S. Figure Skating's learn-to-skate
programme**, so these tests carry `governingBody: USFS` while their `name` stays *Learn to
Skate USA Basic N*. Do not silently call them *moves in the field* or *skills* — see the
vocabulary note below, which this is a third instance of.

## Cross-checked against, but not sourced from

Neither is the anchor; both were read on 06/09/2026 to confirm the basics list is the sport's
and not one programme's idea of it. **All three curricula teach the same movements in nearly
the same order** — the push, the swizzle, the glide, the stop, the two-foot turn, the slalom
— which is the argument for the basics existing as elements at all rather than as one
programme's syllabus.

- **Skate UK** (BIS) — a rink rendering of levels 1–8 at <https://ozonerink.co.uk/skate-uk/>.
  Secondary, and BIS has since rebranded to *Skate UK Fundamentals*, phases rather than
  levels, so rink pages listing *Skate UK Levels 1–10* are describing an older structure.
- **CanSkate** (Skate Canada) — skills descriptions and standards chart at
  <https://www.kwsc.org/data/uploads/pdfs/CanSkate_SkillsDesc_StandardsChart.pdf>. Stages
  Pre-CanSkate to 6, grouped Balance / Control / Agility rather than by level.

## Note on vocabulary

USFS says *moves in the field* where BIS says *skills* and Skate Canada says *skills
assessments*. They are not the same thing and should not be presented as equivalents —
the qualification guides name each body's own term and let the element pages do the
cross-referencing. See `docs/style.md`.

## Downloaded

_Add filename, date (dd/mm/yyyy) and the document's own version marking as things land._

## 03/10/2026: where the documents actually are

`usfigureskating.org/documents/...` URLs return an HTML viewer page, not the PDF. The file
itself is served from `dxbhsrqyrr690.cloudfront.net/sidearm.nextgen.sites/usafs.sidearmsports.com/documents/...`,
which the session proxy refuses, so nothing is downloaded yet. The Moves in the Field link
above (`/sites/default/files/media-files/...`) now answers "Invalid data detected in
QueryString" and the test-requirements page no longer links it.

## Held, downloaded 03/10/2026 from the cloudfront host

| File | Pages | Use |
|---|---|---|
| Singles_Test_Requirements_2026-27.pdf | 8 | Free skating test chart. Contains no moves; "may include skating skills" only |
| 2026-27_Rulebook.pdf | 451 | Includes the **Skating Skills** tests, the current name for Moves in the Field (from "Pre-Preliminary Skating Skills" up). This is the document the turns pass wants |
