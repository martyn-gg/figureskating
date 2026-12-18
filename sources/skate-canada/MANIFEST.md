# Skate Canada — sources

Hub pages: <https://info.skatecanada.ca/index.php/en-ca/guides/338-assessment-guide.html>
· <https://info.skatecanada.ca/index.php/en-ca/rules-of-sport/65-guide-to-starskate.html>

The Assessment Guide is a hub rather than a document. It points at
`program.skatecanada.ca` and `learning.skatecanada.ca`, so the actual PDFs need
downloading from there — I could not get direct URLs out of the hub page, so this
manifest names documents rather than links.

## Core

| ✓ | Document | Where | Why |
|---|---|---|---|
| ☐ | Skills Assessment Resource Guide (Aug 2024) | Assessment Guide → STAR Assessments | The element-level requirements. The direct counterpart of the BIS per-level guidance |
| ☐ | STAR Assessment Resource Guide (Jul 2024) | ditto | The structure of STAR 1–Gold across all streams |
| ☐ | Skills Assessment Sheets | program.skatecanada.ca materials catalogue | What is actually ticked off, which is often clearer than the prose |

## Useful

| ✓ | Document | Where |
|---|---|---|
| ☐ | Freeskate Assessment Resource Guide (2024) | Assessment Guide → STAR Assessments |
| ☐ | Dance Assessment Resource Guide (2024) | ditto |
| ☐ | Summary Documents — skills and patterns | ditto |

## Note on structure

Skate Canada's STAR system runs five streams in parallel — Freeskate, Dance, Skills,
Artistic and Synchro — at STAR 1–10 and Gold. That is a different shape from the BIS
single Skills ladder and from the USFS Moves/Free Skate pair, and the guide should say so
plainly rather than force all three into one table. See `docs/style.md`.

## Downloaded

_Add filename, date (dd/mm/yyyy) and the document's own version marking as things land._

## 03/10/2026: out of scope under the public-material rule

The Assessment Guide hub links its resources to `learning.skatecanada.ca` course enrolment and
`program.skatecanada.ca` shop products. Both need an account or a purchase, so none of it
meets `docs/style.md`'s public-material rule. The public CanSkate page
(skatecanada.ca/learn-to-skate/canskate/) describes the programme (balance, control, agility)
and gives no skills.

## Pattern dance diagrams (downloaded 03/10/2026)

| ✓ | Document | Where | Why |
|---|---|---|---|
| ☑ | Pattern Dance Competition Technical Requirements (12/06/2025), `Pattern-Dance-Competition-Technical-Requirements-2025.pdf` | <https://skateontario.org/wp-content/uploads/2018/04/Pattern-Dance-Competition-Technical-Requirements-2025-Updated-EN-p8fol6-1.pdf> | A diagram per pattern dance, 29 of them. The Canasta Tango and Fiesta Tango patterns are measured from it (tools/dance-pattern), since U.S. Figure Skating does not carry those two. Raster images, so traced from pixels |
| ☑ | Skate Ontario Solo Dance Patterns 2025-26, `Skate-Ontario-Solo-Dance-Patterns-2025-2026.pdf` | <https://skateontario.org/wp-content/uploads/2025/09/Skate-Ontario-Solo-Dance-Patterns-2025-2026-2025-09-24-2.pdf> | The same diagrams for the solo events; a second copy |

## 18/12/2026: the STAR freeskate page, from a public rules page

Martyn, 18/12/2026: the PDFs-only rule is relaxed for Canada. It was there to keep the site
to official documents where they exist and stop it writing probable answers; an official
Skate Canada web page meets that.

- `star-competition-program-requirements.html` (and a `.txt` text extract): Skate Canada,
  *Competition Program Requirements: STAR*, info.skatecanada.ca, rules of sport, page 265,
  last updated 20/11/2026, saved 18/12/2026. The freeskate requirements, STAR 1 to Gold
  Program, are `src/data/grades/skate-canada-star.md`. Pairs, ice dance, artistic, showcase,
  creative improv and synchro on the same page are not used yet.
- Still behind the member login (checked 18/12/2026, "You must login to view this content"):
  CanSkate Element Descriptions and Requirements (updated 06/08/2024), the STAR assessment
  sheets, the resource guides.

### What each section of the STAR rules page feeds (18/12/2026)

The local copy (`star-competition-program-requirements.html` and `.txt`, last updated
20/11/2026 on Skate Canada's side) is kept here, untracked, for reference. Its sections:

| Section | Grade page | Notes |
|---|---|---|
| Freeskate, STAR 1 to Gold Program | `grades/skate-canada-star/` | Every element linked. No page: creative expression routine, backward inside S step, artistic spin; triples not drawn |
| Pairs: Introductory, Open | `grades/skate-canada-star-pairs/` | Pivot figure linked to the death spiral page |
| Ice dance: pattern dances STAR 2/3 to Diamond, solo pattern, partnered and solo free dance, open solo rhythm dance | `grades/skate-canada-star-dance/` | Solo free dance not laid out. No page: Baby Blues, solo short edge element |
| Artistic: STAR 5, 7, 9, Gold | `grades/skate-canada-star-artistic/` | No page: artistic spin |
| Elements: individual and team, STAR 2 to Gold and Open | `grades/skate-canada-star-elements/` | Open category not laid out |
| Synchro: STAR 3, 4, 6, 8, Gold, Open | `grades/skate-canada-star-synchro/` | Assessment detail is in the *Synchronized Skating Assess to Standard* guide, a product page |
| Showcase 1 to 4, Creative Improv 1 to 4 | not used | Performance events with no required elements; prerequisites and lengths only |

The page's own glossary ("Terms used") defines the elements in Skate Canada's words, and is
the place to check a Canadian term before writing it.

### Other official Skate Canada pages, checked 18/12/2026

- info.skatecanada.ca, CanSkate guide (guides/329): public, but every resource links to a
  program.skatecanada.ca product page that needs a login: CanSkate Element Descriptions and
  Requirements (updated 06/08/2024), the lesson plan and circuits guide, the delivery
  standards.
- program.skatecanada.ca: STAR assessment sheets (skills updated 16/04/2026, dance 05/02/2026,
  freeskate 19/08/2026), resource guides and exercise patterns. All "You must login".
- noticeboard.skatecanada.ca, 10/09/2025: all STARSkate skaters first complete CanSkate to
  stage 6.
