/* The three renderers. Every quantity they draw comes from rig-math.js, so the
   views are three projections of one state and cannot contradict each other.
   Top-down owns yaw, side owns pitch, from-behind owns roll. */

import { MOVES, PAIRS, CARRIED, placedAt, pairAt } from './moves.js';
import {
  D2R, anterior, lateral, THIGH, SHIN, UPPER, FORE,
  ankleOf, twoBone, kneeFace, shoulderJoint, elbowFace, bootDir, buildPath, poseAt, profilePoseAt,
  contactAlongOf, PICK_ALONG, bladeZone, onIceOf, edgeOf, BLADE_FRONT, BLADE_BACK, reframe, inBody, outOf, alongOf,
  groundedBy,
} from './rig-math.js';

/* ═══ drawing helpers ════════════════════════════════════════ */
const NS='http://www.w3.org/2000/svg';

const el=(n,a={})=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);return e;};

const unit  = v => { const l = Math.hypot(...v) || 1; return v.map(c => c/l); };
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];

/* A FLAT IS NEITHER, AND THIS TERNARY WAS THE WHOLE RISK — 20/09/2026. Written as a
   two-way test it answered "inside" for anything that was not an outside edge, which
   would have coloured a flat as an inside edge in four places at once: the same shape
   as the featured filter that absorbed twenty-four twizzles and the loop that discarded
   an authored hand. docs/model.md has had it on the list since 30/08.

   The neutral ink is not a new token. `PathThumb` has drawn a straight segment in
   `--ink-soft` since it was written, with the reason in its own comment — "a straight
   segment has no edge to name and both blades take the neutral ink" — and one component
   being right while the rest of the repository did not know is two copies of a fact
   with one of them wrong. This is the other copy, corrected. */
const edgeCol = e => e === 'O' ? 'var(--edge-out)' : e === 'I' ? 'var(--edge-in)' : 'var(--ink-soft)';

/* Left and right keep their own colour in every view, so you can read which
   way round the skater is without waiting for the boot to turn. */
/* One limb colour. Which foot is carried by the letter on the boot, which is
   where the brief already put identity; colour is free to stop competing for it. */
const LIMB = 'var(--limb)';

/* WHERE THE CAMERA STANDS, per view — the one fact that both the depth ordering
   and the boot's toe/heel test are read off, so they cannot drift apart.

   Side: the along-track axis is plotted with +t to the right, so a skater going
   forwards travels left to right, which is the way a diagram is read. That puts
   the camera on the skater's RIGHT, at +n; standing on their left gives the same
   picture mirrored. Depth is across-track, larger n nearer.

   Rear: plotted with +n to the right, which is what standing behind someone
   looks like — their right hand on your right. The camera is at -t, depth is
   along-track, smaller t nearer.

   Both return "how near the camera", so the sign is the whole content. The side
   one was backwards until 29/08/2026, where it contradicted the toe/heel test
   twenty lines below: depth ordered from the skater's left, boots drawn from
   their right. */
const NEARER = { side: q => q.n, rear: q => -q.t };

/* The casing: an outer stroke in the panel's own colour, so it costs no contrast
   and reads as depth rather than as another thing to learn. It belongs to the
   limb in front, which is enforced by draw order rather than by choosing — the
   nearer limb is drawn last and cases over what it crosses. Casing the further
   limb is unrepresentable, not merely discouraged. */
const CASE = 5;

/* Depth is carried by STROKE WEIGHT, not by opacity or by hue.
   Colour is identity — which foot — and must stay at full strength in both
   schemes, so the pale limb of the pair cannot also be the dim one. Opacity was
   doing the opposite: it dimmed the free limb, and in dark that limb is already
   the lower-contrast half, so the two channels multiplied and it vanished.
   Weight is a channel that costs no contrast.
   Role, not depth-per-frame: the skating leg is the heavy one for as long as it
   is the skating leg. It swaps at a landing, where the skater's weight really
   does swap, and nowhere else — a per-frame depth test would trade the weights
   as the free leg passes through, which reads as a flicker, not as space. */
const LIMB_W = { skating: 5.4, free: 3.0 };
/* Arms take the same treatment for the same reason. They are not the subject of
   the leg finding, but FROM BEHIND is read for lean and alignment and that is
   partly the shoulder line — an arm dimmed to .8 in the paler hue fails there
   exactly as a leg did. One weight, no role split: both arms are equally the
   subject. Sits just above the free leg so it never outranks the skating one. */
const ARM_W = 3.2;

/* Projected bend below which an elbow is not drawn, joint circle included.
   model.md already said stop drawing the elbow once the arm is near end-on; that
   rule predates the joint circle, which had been sitting on the shoulder-to-hand
   line ever since. One stroke width: at that point the joint is inside the line
   that would be drawn without it, so drawing it claims a bend the picture cannot
   show. Same number for the polyline and the circle, because they are one claim. */
export const ARM_END_ON = ARM_W;

/* WHICH HAND IS WHICH, and when the guide says so.

   A move whose author asserted a distinction between the hands gets letters; one
   that did not gets none. Exactly the boots' rule, where an element that stays on
   one foot gets no L/R tag because the model makes no distinction there.

   It follows the DATA, not a measurement of it. The first proposal used a 12 cm
   threshold on the two hands in the shoulder frame, which was its weakest number:
   every other constant in this repository comes from the equipment — the rocker's
   radius, the cuff's 28 deg, the boot's 10 deg — and there is no physical fact
   behind "how far apart must two hands be before we name them". The flag also
   deletes the question of what happens to a pose sitting either side of it. */
export function armsAuthored(move){
  return move.keys.some(k => (k.LH && k.LH.authored) || (k.RH && k.RH.authored));
}

/* THE GLYPHS TAKE A CONTACT, NOT A BOOLEAN — 30/08/2026.

   Each of these used to take `skating`, and it decided three separate things at
   once: how heavily the boot is drawn, whether the runner takes an edge colour,
   and whether an edge dot appears. Those came apart the moment a foot could be on
   the ice without being on a blade. They are two questions now:

     planted — on the ice by any means. Decides WEIGHT. A picked foot is bearing
               load and must not be drawn as though it were in the air.
     bladed  — on the ice on a runner. Decides EDGE COLOUR and the DOT, both of
               which name a biting edge, and a pick has none to name.

   What is left is the pick's own picture: the runner up out of the ice and the
   teeth in it. That is drawn by giving the runner the limb colour rather than an
   edge colour, and the teeth full ink rather than the faint wash they carry when
   they are only along for the ride. */
const planted = c => c != null;
/* HAS AN EDGE THE ICE IS ON — and a skid does. It rides one, it just cannot grip
   along it, which is a fact about direction and not about the edge. So a skid
   takes an edge colour and an edge dot like any blade; what says it is a stop is
   the contact mark, which runs the length of the runner instead of ringing one
   point of the rocker. The first version of this had a skid drawn edgeless, on
   the reasoning that a skid must be flat — see SKID_MIN_YAW for why that is wrong. */
const bladed  = c => c === 'blade' || c === 'skid';

/* boot seen from above: toe at +x */
function bootTop(edge, contact, foot){
  const g = el('g');
  g.appendChild(el('path',{d:'M -15 -6.5 L 4 -8 Q 13.5 -7 15.5 0 Q 13.5 7 4 8 L -15 6.5 Q -18 0 -15 -6.5 Z',
    fill:'var(--paper)',stroke:LIMB,'stroke-width':planted(contact)?2.6:1.7,
    'stroke-linejoin':'round'}));
  /* Looking down into the boot: the cuff opening at the heel end and the tongue
     running forward from it (17/12/2026). */
  g.appendChild(el('path',{d:'M -6.5 0 Q -6.5 -4.6 -11 -4.6 Q -15.2 -4.6 -15.2 0 Q -15.2 4.6 -11 4.6 Q -6.5 4.6 -6.5 0 Z M -6.5 -2.4 L 2 -3 M -6.5 2.4 L 2 3',
    fill:'none',stroke:LIMB,'stroke-width':1,opacity:.5}));
  g.appendChild(el('line',{x1:-14,y1:0,x2:16,y2:0,
    stroke:bladed(contact)?edgeCol(edge):planted(contact)?'var(--ink)':'var(--free)',
    'stroke-width':2.8,'stroke-linecap':'round'}));
  return g;
}

/* Boot seen from BENEATH: toe at +x, and the blade is the whole point of it.

   Added 30/08/2026, Martyn's call, and it is the fourth glyph rather than a variant
   of the third. When the boot's up-axis points at the camera the plan view is the
   right picture — but WHICH FACE is toward you decides what is actually there, and
   mirroring the top of a boot does not draw its underside. From beneath, a figure
   boot is almost entirely blade: a steel runner standing proud of the sole, with
   the pick at the front, and the footprint behind it. Measured across the six
   moves, 285 of 697 plan frames have the sole toward the camera, and they are
   exactly where you would guess — every plan frame of the spiral and its checked
   variant, and most of the teapot's, because a raised or reaching free foot shows
   its underside to a camera behind the skater.

   It is also the most model-relevant picture in the guide. The blade is what this
   whole repository is about, and this is the only view that shows the runner whole.

   No edge dot: the dot marks a BITING edge, and a boot showing its sole is a boot
   off the ice. Every one of those 285 frames is a free boot, and a skating boot can
   never reach this glyph — a blade on the ice has its up-axis pointing up, never at
   a camera beside or behind the skater. */
function bootSole(edge, contact, foot){
  const skating = bladed(contact), weight = planted(contact);
  const g = el('g');
  /* The same footprint as the plan view. Handedness is the transform's job — the
     glyph is drawn in the boot's own frame and the plan branch mirrors it. */
  g.appendChild(el('path',{d:'M -15 -6.5 L 4 -8 Q 13.5 -7 15.5 0 Q 13.5 7 4 8 L -15 6.5 Q -18 0 -15 -6.5 Z',
    fill:'var(--paper)',stroke:LIMB,'stroke-width':weight?2.6:1.7,'stroke-linejoin':'round'}));
  /* The mounting plates, faint — they are what tells you this is the underside and
     not the top, before you have read the blade. */
  for (const x of [-10.5, 9]) g.appendChild(el('rect',{x:x-2.5,y:-5,width:5,height:10,
    fill:'none',stroke:LIMB,'stroke-width':1,opacity:.35,rx:1}));
  /* The runner. Drawn as a solid rather than a line, because from here it has width
     and the width is the two edges — the thing the guide exists to explain. */
  g.appendChild(el('rect',{x:-13.5,y:-1.9,width:27.5,height:3.8,rx:1,
    fill:skating?edgeCol(edge):'var(--free)',stroke:'var(--ink)','stroke-width':.9}));
  /* Toe pick, seen from underneath: the teeth stand out past the front of the runner. */
  g.appendChild(el('path',{d:'M 14 -1.9 L 17.4 -1.2 L 15.6 0 L 17.8 1.1 L 14 1.9 Z',
    fill:skating?'var(--ink)':LIMB,opacity:skating?.8:.45}));
  return g;
}

/* Where a pick touches, in the side glyph's own units: the deepest tooth of the
   toe pick, drawn at (PICK_ALONG, 3.2). A blade's contact point slides along the
   rocker with pitch and comes from contactAlong; a pick's does not move, because
   teeth do not roll. Both end up at the origin after the glyph's shift, which is
   the point the boot pivots about — and it is the same shift the MODEL steps back
   by to place the ankle, which is why the distance is imported rather than typed
   here. Drawn at one distance and reasoned about at another, the leg comes out of
   the toe. */
const PICK_TOOTH_Y = 3.2;

/* boot seen from the side: toe at +x, blade and pick beneath */
function bootSide(edge, contact, along, foot, release = false){
  const skating = bladed(contact), weight = planted(contact), picked = contact === 'pick';
  /* A RELEASE — 17/12/2026. A blade turning on the ice as its weight leaves it, the
     gliding foot of a mohawk as the new foot lands. The ISU's answer on turns is that
     they "must not be jumped or scraped", and Colledge (Skating, January 1965) has the
     old foot "leave the ice simultaneously". So it is drawn as what it is: a blade
     pivoting about its contact, ringed there, with no bar along the runner. */
  const skid = contact === 'skid' && !release;
  /* The glyph is drawn with the blade's midpoint at x=0, then shifted so that
     whichever part of the blade is actually touching sits at the origin — which
     is the point the whole boot pivots about. */
  const g = el('g',{transform:`translate(${(-along).toFixed(2)} 0) translate(0 -4)`});

  /* The rocker's real sag is about 4 mm across the blade and invisible at this
     size, so it is drawn roughly six times deeper — the same licence taken with
     the edge separation. The contact position is computed from the true radius. */
  const SAG = 0.0098;
  const bladeY = x => 4 - SAG * x * x;
  const under = [];
  for (let x = -12; x <= 18.001; x += 1.5) under.push(`${x.toFixed(1)} ${bladeY(x).toFixed(2)}`);

  /* THE BOOT, DRAWN AS A BOOT — 17/12/2026. Martyn asked for something more natural,
     with the Axel shorts as the reference. It was an eight-point polygon with a notch
     in the top. It is now the silhouette of a figure boot: a heel cup that bulges
     behind, a tall shaft, the tongue standing above the cuff, the instep falling to
     a rounded toe box, a stacked heel and a thin sole. Under it the blade is a blade:
     two stanchions down from the sole and the heel, and the runner below them, which
     is what carries the edge colour. The shaft opening sits where the old one did, so
     the leg still enters the boot where the ankle is; the runner's underside, the
     contact point and the pick teeth are unchanged to the hundredth. The shaft rakes
     forward a little, as a figure boot's does, which also centres the opening on the
     shin of a bent knee: the ankle is at (-5, -11) here (ANKLE_BACK, ANKLE_UP). */
  const ink = weight ? 1 : .55;
  /* The blade first, so the boot's sole overlaps the tops of the stanchions. */
  for (const d of ['M -9.6 -3.2 L -4.6 -3.2 L -5.8 0.4 L -9.2 0.4 Z',
                   'M 6 -3.2 L 15.6 -3.2 L 14.4 0.4 L 8.2 0.4 Z'])
    g.appendChild(el('path',{d, fill:LIMB, opacity:.38*ink, 'data-stanchion':''}));
  g.appendChild(el('path',{
    d:`M -12 0.2 Q -12.6 1.4 -12 ${bladeY(-12).toFixed(2)} L ${under.slice(1).join(' L ')} L 18 0.2 Z`,
    fill:skating?edgeCol(edge):LIMB,stroke:'none',opacity:skating?1:picked?.6:.32,'data-runner':''}));

  g.appendChild(el('path',{d:'M -9.6 -6 C -11.2 -8.5 -11.8 -12 -11.2 -15.5 C -10.8 -18.4 -10.2 -20.6 -9.6 -22.6 ' +
    'Q -9.3 -23.6 -8.3 -23.4 L 3.8 -22.4 Q 6.4 -23.8 7.2 -22.2 Q 7.3 -21.4 6.8 -20.4 ' +
    'C 6.6 -16.6 7.6 -12.2 10.8 -9.6 C 13.8 -7.6 17.4 -7.4 17.6 -5.4 Q 17.4 -3.9 15.2 -3.9 ' +
    'L -3 -3.9 Q -3.6 -5.6 -4.8 -6 Z',
    fill:'var(--paper)',stroke:LIMB,'stroke-width':weight?1.9:1.3,
    'stroke-linejoin':'round','data-boot-shell':''}));
  /* Stacked heel and sole, in the outline's own colour. */
  g.appendChild(el('path',{d:'M -10 -6.2 L -4.6 -6.2 L -4.3 -3 L -9.7 -3 Z M -3.2 -4.1 L 15.4 -4.1 L 15 -3 L -3 -3 Z',
    fill:LIMB, opacity:.85*ink}));
  /* Laces down the instep, and the line of the cuff's padding: enough to read as a
     laced boot at this size without drawing every eyelet. */
  g.appendChild(el('path',{d:'M 4.8 -19.6 L 7 -19 M 5.2 -16.6 L 7.4 -15.8 M 6.2 -13.6 L 8.4 -12.4 M -10.2 -19.8 Q -3 -19.2 4.2 -19.9',
    fill:'none',stroke:LIMB,'stroke-width':.9,opacity:.5,'stroke-linecap':'round'}));

  /* Toe pick: teeth at the front, reaching to about the blade's lowest plane.
     That is why engaging them takes a real pitch — they are barely proud of the ice. */
  g.appendChild(el('path',{
    d:`M 15.5 -2.4 L 16.4 2.6 L 17.1 0.6 L ${PICK_ALONG} ${PICK_TOOTH_Y} L 18.4 0.9 L 18.6 -2.6 Z`,
    fill:weight?'var(--ink)':LIMB,opacity:picked?1:skating||skid?.75:.3}));

  /* The contact marker rings whatever is actually touching: the point on the
     rocker for a blade, and the teeth for a pick. Both sit at the origin after the
     translate above, which is the point the boot pivots about. */
  if(skid){
    /* A SKID TOUCHES ALONG ITS LENGTH, so a ring round one point of the rocker
       would be the wrong claim — that is the picture for a blade, which touches a
       centimetre or two. A bar under the whole runner says what a skid is, and it
       is the only mark in this file that means "not one place". */
    g.appendChild(el('line',{x1:-11,y1:5.4,x2:17,y2:5.4,stroke:'var(--ink)',
      'stroke-width':1.8,'stroke-linecap':'round',opacity:.85}));
  } else if(weight && contact !== 'knee'){
    /* A KNEE ON THE ICE is ringed at the knee, not here: the blade is in the air behind it. */
    g.appendChild(el('circle',{cx:along.toFixed(2),cy:(picked?PICK_TOOTH_Y:bladeY(along)).toFixed(2),r:2.6,
      fill:'none',stroke:'var(--ink)','stroke-width':1.3,opacity:.85}));
  }
  return g;
}

/* Boot seen end-on — and a boot from the front is not a boot from the back.
   facing +1 = toe toward the viewer (rounded toe box, laces, pick teeth),
   facing −1 = heel toward the viewer (square heel, tall cuff, back seam).
   This is also where the edge itself becomes visible: the blade tips and
   the biting side is the one touching the ice. */
function bootEnd(edge, contact, foot, facing, dotSide){
  const g = el('g',{transform:'translate(0 -2.2)'});   // edge marker sits on the ice
  const skating = bladed(contact), weight = planted(contact);
  const col = skating ? edgeCol(edge) : 'var(--free)';
  const stroke = weight ? 'var(--ink)' : 'var(--free)';
  const sw = weight ? 2.6 : 1.7;

  /* At this size the silhouette does the work, not the detail — so the toe
     is drawn narrow and domed with the pick jutting below, and the heel wide,
     square and tall. Different outlines, not just different insides. */
  if(facing > 0){
    g.appendChild(el('path',{d:'M -5.6 -20 Q 0 -22.4 5.6 -20 L 7.6 -8 Q 8.2 -4 4.4 -4 L -4.4 -4 Q -8.2 -4 -7.6 -8 Z',
      fill:'var(--paper)',stroke,'stroke-width':sw,'stroke-linejoin':'round'}));
    g.appendChild(el('path',{d:'M -3.6 -17.4 L 3.6 -14.8 M -3.6 -13.6 L 3.6 -11 M -3.6 -9.8 L 3.6 -7.2',
      fill:'none',stroke,'stroke-width':1.35,opacity:.62,'stroke-linecap':'round'}));
    g.appendChild(el('path',{d:'M -3 -4 L -3 1.4 L -1.5 -0.2 L 0 1.4 L 1.5 -0.2 L 3 1.4 L 3 -4 Z',
      fill:stroke}));                                   // toe pick, head-on
  } else {
    /* The heel cup is rounded and the shaft flares a little at the collar, as a real
       boot does; the stacked heel sits under it (17/12/2026). */
    g.appendChild(el('path',{d:'M -8.8 -25 Q 0 -26.2 8.8 -25 L 8.2 -17 Q 9.6 -8.6 6.2 -6.6 L -6.2 -6.6 Q -9.6 -8.6 -8.2 -17 Z',
      fill:'var(--paper)',stroke,'stroke-width':sw,'stroke-linejoin':'round'}));
    g.appendChild(el('path',{d:'M -6 -6.6 L 6 -6.6 L 5.4 -4 L -5.4 -4 Z',fill:stroke,opacity:.85}));
    g.appendChild(el('line',{x1:0,y1:-24.6,x2:0,y2:-7.4,stroke,'stroke-width':1.2,opacity:.45}));
    g.appendChild(el('line',{x1:0,y1:-4,x2:0,y2:1.4,stroke:'var(--ink-soft)','stroke-width':2.6,opacity:.6}));
  }
  /* The dot marks the BITING edge, which is a fact about a blade that is on the
     ice. A free foot is in the air — the glyph says so in --free — so it has no
     biting edge and gets no dot. It was drawn on both, so every raised foot in
     the guide asserted ice contact the model was simultaneously denying.

     Which side it falls on is the boot's own lateral axis seen through this
     view, handed in as dotSide, not a rule about where the toe points. On a
     skating boot the two agree exactly, because a blade on the ice lies along
     its own tracing; on a free boot, whose direction is built from the shin,
     they part company — which is precisely where the wrong dot was appearing. */
  /* AND NO DOT ON A FLAT — 20/09/2026. The dot marks which side of the blade is
     biting, and on a flat neither is: BIS define it as the DOUBLE tracing of a skate
     running straight, both edges cutting. A dot would have to pick a side and there
     is not one, and `onLeft` above would have picked "not outside, therefore inside"
     without being asked. The fact that both edges are down lives in the tracing,
     which draws two lines — the same division of labour as everywhere else here.
     tools/boot.mjs asserts it from both sides. */
  if(skating && (edge === 'O' || edge === 'I')){
    const onLeft = (foot==='L') === (edge==='O');      // which side of the blade bites
    g.appendChild(el('circle',{cx:(onLeft?dotSide:-dotSide)*3.2, cy:2.2, r:3.2,
      fill:col,'data-edge-dot':onLeft?'skater-left':'skater-right'}));
  }
  return g;
}

/* ═══ view: top-down ═════════════════════════════════════════ */
/* OPTS, 17/12/2026 (docs/spec-pairs.md): a pair scene draws two of these into one svg.
   `box` is the scene's world bounds and `pad` its margin, so both partners share one scale;
   `place` sets this move's frame in the world, `{x, y, deg}`; `bs` is the body's scale,
   life size in a pair, so that two hands that meet in the model meet on the page. */
function viewTop(svg, move, path, frames, SHOW, OPTS = {}){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const p of path){x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y);}
  if (OPTS.box) ({x0, y0, x1, y1} = OPTS.box);
  /* The panel takes the shape of what it holds. A fixed landscape box was
     letterboxing a lobe, which is portrait — hence a top-down card that was half
     empty on a phone, with the tracing shrunk to a hairline to fit the one axis
     that did not need shrinking. Clamped at both ends so a long run does not
     become a strip and a compact one does not become a tower.

     VBASE is near the panel's real CSS width at phone size on purpose: every
     stroke here is written in viewBox units, so a box twice the rendered width
     halves every line. It renders bolder on a wide screen, which is the right
     direction to be wrong in. */
  /* The bbox above is the TRACING only, and the body is drawn around it — so a
     free leg extended at the start or the end of a move reached outside the box
     and was cut off. It always did; a fixed 880-unit landscape box had so much
     dead space that the overhang landed in it. Tightening the box to the content
     removed the accident that was hiding it.

     So measure the body too. Every limb point is stored as (t,n) offsets from
     the hip in centimetres and drawn at BS, which makes the maximum overhang
     exactly computable from the poses — no rig solving, no guessed padding, and
     it holds for a spiral's reach as well as a waltz jump's. Intermediate joints
     (knee, elbow) can bow outside the line between their ends, hence the 1.15;
     JOINT covers the stroke and joint-circle radii, which are drawn in screen
     units and so are not scaled by BS. */
  const BS = OPTS.bs ?? 1.2;
  let reach = 0;
  for(const fr of frames){
    const ps = fr.pose;
    /* MEASURED FROM THE PATH, NOT FROM THE HIP — 20/09/2026.

       This loop took each marker's offset from the hip and called that the
       overhang. But the box is measured from the TRACING, and viewTop does not
       put the hip on the tracing: it puts the SKATING BLADE there and hangs the
       hip off it, at minus that blade's own offset. So every marker is actually
       drawn at its hip offset PLUS the blade's, and the padding was short by the
       blade's offset in each axis.

       It went unseen because on an edge that offset is lean, a dozen centimetres,
       and the padding had that much slack. A snowplough stop is two blades turned
       forty degrees apart, which puts the skating blade a long way to one side of
       the hip — and the foot marker landed 17 px outside the panel in every frame
       of it, and 18 in its backward twin. Found by framing.mjs the day Playwright
       first ran on this machine, having been wrong since the box was tightened.

       The expression below is the renderer's own `hip = at(-ot,-on)` and `rel(q)`
       read back as a distance, rather than a guess at what they come to.

       THE OFFSET COMES OFF THE PATH POINT — 20/09/2026. It used to be re-derived here
       from `pose.skate`, in a second place, and the path now carries it because a held
       offset is a function of the history and one pose has not got one. Two expressions
       of the placement became one, and this loop and the placement below cannot
       disagree about it any more. */
    const ot = fr.p.ot || 0, on = fr.p.on || 0;
    reach = Math.max(reach, Math.abs(ot), Math.abs(on));        // the hip itself
    for(const k of ['L','R','LH','RH','sh']){
      const q = ps[k]; if(!q) continue;
      reach = Math.max(reach, Math.abs((q.t||0) - ot), Math.abs((q.n||0) - on));
    }
  }
  const JOINT = 14;
  const VBASE=440, pad = OPTS.pad ?? Math.max(55, reach * BS * 1.15 + JOINT);
  const wRaw=x1-x0+pad*2, hRaw=y1-y0+pad*2;
  const ar=Math.min(2.2,Math.max(0.85,wRaw/hRaw));
  const VW=VBASE, VH=Math.round(VBASE/ar);
  const w=wRaw, h=hRaw, s=Math.min(VW/w,VH/h);
  svg.setAttribute('viewBox',`0 0 ${VW} ${VH}`); svg.textContent='';
  const place = OPTS.place ? ` translate(${OPTS.place.x} ${OPTS.place.y}) rotate(${OPTS.place.deg})` : '';
  const root=el('g',{transform:`translate(${(VW-w*s)/2-(x0-pad)*s} ${(VH-h*s)/2-(y0-pad)*s}) scale(${s})${place}`});
  svg.appendChild(root);

  const d = pts => pts.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  /* The whole tracing, faint, so the part not yet skated is still legible as the
     shape the move makes. It was thin enough to disappear at phone size. */
  /* THE SECOND TRACING — 04/10/2026, Session 32. docs/model.md, *The second tracing*, has
     the specification. Every foot with a runner on the ice leaves a line, the reference
     foot's being the path. The other foot's contact is placed the way the foot itself is,
     off the hip, but at true scale: `p + (q − offset)`, where the glyph is drawn at BS.

     A HANDOVER BREAKS THE PATH. When the reference passes from one foot to the other on the
     ice, buildPath displaces the path so the hip does not move, and a polyline drawn
     straight through would join the old blade's contact to the new one's: the sideways
     zigzag marching drew. Broken there, the two feet's lines carry on as their own. */
  const handover = i => i > 0 && frames[i].pose.skate && frames[i - 1].pose.skate
    && frames[i].pose.skate !== frames[i - 1].pose.skate;
  const isRunner = (po, w) => { const c = onIceOf(po, w); return c === 'blade' || c === 'skid'; };
  const isRef = (i, w) => frames[i].pose.skate === w && isRunner(frames[i].pose, w);
  const contactAt = (i, w) => {
    const { p, pose } = frames[i], q = pose[w], ot = p.ot || 0, on = p.on || 0;
    const T = [Math.cos(p.th), Math.sin(p.th)], N = [-Math.sin(p.th), Math.cos(p.th)];
    return { x: p.x + T[0] * (q.t - ot) + N[0] * (q.n - on), y: p.y + T[1] * (q.t - ot) + N[1] * (q.n - on), i };
  };
  /* Runs of a foot's SECOND line up to frame `upto`: consecutive frames where it has a
     runner down and is not the reference, each extended by one point into a neighbouring
     frame where the same foot IS the reference, so the line meets the path at a handover. */
  const secondRuns = (w, upto) => {
    const out = []; let cur = null;
    for (let i = 0; i <= upto; i++) {
      const po = frames[i].pose, sec = po[w] && isRunner(po, w) && !isRef(i, w);
      if (sec) {
        if (!cur) { cur = []; if (i > 0 && isRef(i - 1, w)) cur.push(contactAt(i - 1, w)); }
        cur.push(contactAt(i, w));
      } else if (cur) {
        if (isRef(i, w)) cur.push(contactAt(i, w));
        out.push(cur); cur = null;
      }
    }
    if (cur) out.push(cur);
    return out.filter(r => r.length > 1);
  };
  const pathRuns = upto => {
    const out = []; let cur = [];
    for (let i = 0; i <= upto; i++) { if (handover(i)) { out.push(cur); cur = []; } cur.push(path[i]); }
    out.push(cur);
    return out.filter(r => r.length > 1);
  };
  const last = frames.length - 1;
  for (const r of pathRuns(last))
    root.appendChild(el('path',{d:d(r),fill:'none',stroke:'var(--ink)',opacity:.16,'stroke-width':3/s}));
  for (const w of ['L', 'R']) for (const r of secondRuns(w, last))
    root.appendChild(el('path',{d:d(r),fill:'none',stroke:'var(--ink)',opacity:.16,'stroke-width':3/s,'data-trace':'second'}));

  const live=el('g'); root.appendChild(live);
  const body=el('g'); root.appendChild(body);

  /* A PINNED FOOT STAYS PUT IN THIS VIEW TOO — 04/10/2026, Session 29. The pin is
     made in true centimetres (rig-math.js, *a contact pinned to the ice*), and this
     view draws the body BS times life against a true-scale tracing, so a foot placed
     at hip + BS·q would slide by (BS − 1) of however far the hip went, 0.2 of it.
     The point of a pin is that the toe does not move, so while a run lasts the foot
     is drawn where it was drawn on the run's first frame. What gives instead is the
     enlargement, which no reader measures: the foot is (BS − 1) of the hip's travel
     nearer the hip than BS·q would put it. No move without a pin reaches this. */
  const pinDrawn = frames.map(() => ({}));
  for (const w of ['L', 'R']) {
    let anchor = null;
    frames.forEach((fr, i) => {
      const q = fr.pose[w];
      if (!(q && q.pin)) { anchor = null; return; }
      if (!anchor) {
        const { p } = fr, ot = p.ot || 0, on = p.on || 0;
        const T = { x: Math.cos(p.th), y: Math.sin(p.th) }, Nv = { x: -Math.sin(p.th), y: Math.cos(p.th) };
        anchor = { x: p.x + (T.x * (q.t - ot) + Nv.x * (q.n - on)) * BS,
                   y: p.y + (T.y * (q.t - ot) + Nv.y * (q.n - on)) * BS };
      }
      pinDrawn[i][w] = anchor;
    });
  }
  // BS is hoisted above the fit, which needs it to measure the body's overhang.
  // Deliberately ~4× life: at true scale a skater is a speck against a four-metre
  // lobe, and rotation — the whole point of this view — becomes unreadable. The
  // tracing stays true; only the body is enlarged.

  return frame => {
    const {p, pose, idx} = frame;
    live.textContent=''; body.textContent='';

    /* THE TRACE SO FAR, in three states rather than two — 19/09/2026.

       Solid where a blade is running along its own line, dashed while airborne,
       and SMEARED where the reference blade is skidding. A blade sliding across
       itself does not leave a curve: its whole length sweeps sideways, so what is
       on the ice afterwards is a band, and drawing a thin line there would be the
       most confident lie this view could tell — it is the only mark in the guide a
       reader is meant to take as a record of what the blade did.

       The band's width is not authored and could not be: it is the blade's own
       length foreshortened by how far the boot is turned off the line of travel,
       BLADE_FRONT − BLADE_BACK by sin(yaw), which is zero at a true-running blade
       and the whole runner at a right angle. Same derivation the glyph uses, in
       the same centimetres — the tracing is drawn at true scale here, only the
       body is enlarged.

       A run breaks on a change of state, and ON NOTHING ELSE. It used to break on
       the yaw as well, in ten-degree buckets, because the band was drawn as one
       round-capped STROKE and a stroke carries one width — which is true of a held
       stop, where the yaw never moves and the run is a single stroke, and false of
       the first move whose yaw SWEEPS. A two-foot turn puts the blade through 130
       degrees, so it bucketed into thirteen short strokes of rising width, each one
       round-capped: a caterpillar of overlapping discs where the mark should taper.
       Every checker was green. It was found by looking, which is the third time a
       glyph has been wrong in a case it had never met — ask which of a branch's
       inputs have only ever had one value.

       So the band is a FILLED SHAPE now rather than a stroke, with its half-width
       read off each frame's own yaw. It tapers exactly, it has no seams, and the
       bucket is gone. The ends are square where the old caps were round, which
       shortens the two held snowploughs' marks by half a blade at each end — the
       mark starts where the blade started skidding rather than half a runner
       before it.

       MEASURED, and the measurement corrected the sentence that was here first.
       tools/frame-svg.mjs over all sixteen moves at seven times, 336 frames
       hashed before and after: 24 moved, all of them the TOP view of four moves —
       snowplough, ploughBack and the two turns. The first draft of this note said
       five, counting the T-stop, and the T-stop did not move: its skid is the
       TRAILING blade and the mark is the reference blade's, which on a T-stop is
       gliding. Only a skidding REFERENCE blade draws a band. */
    let run=[], runKey=null;
    /* THE MARK IS DRAWN WHERE THE REFERENCE BLADE HAS A CONTACT, not merely where there
       is a reference — 20/09/2026. `!po.skate` reads "is there a reference blade" and was
       being used to mean "is anything on the ice", which is the conflation onIceOf's own
       header warns about, one layer up. `skate` carries from the left key, so a blade that
       left the ice at a key went on drawing a tracing until the next one: six frames of the
       waltz, from a blade up to thirty centimetres in the air. */
    const stateOf = f => {
      const po = f.pose;
      const on = po.skate ? onIceOf(po, po.skate) : null;
      if (!on) return { air:true, yaw:0, edge:po.edge };
      const q = po[po.skate];
      /* A RELEASING blade (17/12/2026) turns where it stands as the weight comes off it:
         it leaves no swept band, and the tracing runs on as an edge. */
      const skid = on === 'skid' && !q.release;
      return { air:false, skid, yaw: skid ? (q.yaw || 0) : 0, edge:po.edge };
    };
    const keyOf = st => `${st.air?'a':st.skid?'s':'e'}${st.edge}`;
    const flush=()=>{ if(run.length>1){
      const st=run.st;
      if(st.skid){
        /* THE SWEPT BAND, as a shape. Its half-width at a point is the blade's own
           length foreshortened by how far THAT frame's boot is turned off the line
           of travel — so a sweeping yaw draws a mark that widens and narrows with
           the turn, which is what a two-foot turn leaves on the ice. The floor is
           the tracing's own stroke width, so a blade barely off its line still
           reads as a mark rather than vanishing to a hairline.

           Offset along each point's OWN normal, not the run's: the path may curve
           under the skid, and a single normal would shear the band. */
        const half=i=>Math.max(2.1/s,
          Math.abs(Math.sin((run.yaws[i]||0)*D2R))*(BLADE_FRONT-BLADE_BACK)/2);
        const lo=[], hi=[];
        for(let i=0;i<run.length;i++){
          const nx=-Math.sin(run[i].th), ny=Math.cos(run[i].th), h=half(i);
          lo.push(`${run[i].x+nx*h} ${run[i].y+ny*h}`);
          hi.push(`${run[i].x-nx*h} ${run[i].y-ny*h}`);
        }
        live.appendChild(el('path',{d:`M ${lo.join(' L ')} L ${hi.reverse().join(' L ')} Z`,
          fill:edgeCol(st.edge),stroke:'none',opacity:.32}));
      } else {
        const seg=el('path',{d:d(run),fill:'none','stroke-width':4.2/s,'stroke-linecap':'round',
          stroke: st.air?'var(--ink-soft)':edgeCol(st.edge)});
        if(st.air) seg.setAttribute('stroke-dasharray',`${6/s} ${7/s}`);
        live.appendChild(seg);
      }} };
    for(let i=0;i<=idx;i++){
      const st=stateOf(frames[i]), k2=keyOf(st);
      /* The reference line breaks at a handover; the second lines below carry each foot on. */
      if(runKey!==null && handover(i)){ flush(); runKey=k2; run=[path[i]]; run.st=st; run.yaws=[st.yaw]; continue; }
      /* The yaw travels with the point now, because the band's width is per-point.
         Carrying it on the run instead — which is what the bucket key amounted to —
         is the thing that made a sweeping skid draw as a row of discs. */
      if(runKey===null){runKey=k2;run=[path[i]];run.st=st;run.yaws=[st.yaw];}
      else if(k2!==runKey){ flush(); runKey=k2; const keep=run[run.length-1], keepY=run.yaws[run.yaws.length-1];
        run=[keep,path[i]]; run.st=st; run.yaws=[keepY,st.yaw]; }
      else { run.push(path[i]); run.yaws.push(st.yaw); }
    }
    flush();

    /* THE SECOND LINES SO FAR, each foot's own: solid in its own edge's colour where it
       grips, a band where it skids. The band's half-width is the runner's length by the
       sine of the angle between where the boot points and where the contact is actually
       going, read off successive contacts, because a second blade's direction of travel is
       not the path's (docs/model.md, *The second tracing*). */
    for (const w of ['L', 'R']) for (const r of secondRuns(w, idx)) {
      const stOf = pt => { const po = frames[pt.i].pose;
        return { skid: onIceOf(po, w) === 'skid', release: !!(po[w] && po[w].release), edge: edgeOf(po, w) }; };
      const travel = k => { const a = r[Math.max(0, k - 1)], b = r[Math.min(r.length - 1, k + 1)];
        return Math.atan2(b.y - a.y, b.x - a.x); };
      const heading = pt => { const { p: pp, pose: po } = frames[pt.i], q = po[w];
        const dir = (q && q.dir) || po.dir;
        return pp.th + (dir === 'B' ? Math.PI : 0) - (q.yaw || 0) * D2R; };
      let sub = [], key = null;
      const out = (pts, st) => {
        if (pts.length < 2) return;
        /* A releasing blade turns about where it stands and marks nothing to speak of. */
        if (st.release) return;
        if (st.skid) {
          const lo = [], hi = [];
          pts.forEach(pt => {
            const k = r.indexOf(pt), tv = travel(k);
            const h = Math.max(2.1 / s, Math.abs(Math.sin(heading(pt) - tv)) * (BLADE_FRONT - BLADE_BACK) / 2);
            const nx = -Math.sin(tv), ny = Math.cos(tv);
            lo.push(`${pt.x + nx * h} ${pt.y + ny * h}`); hi.push(`${pt.x - nx * h} ${pt.y - ny * h}`);
          });
          live.appendChild(el('path',{d:`M ${lo.join(' L ')} L ${hi.reverse().join(' L ')} Z`,
            fill:edgeCol(st.edge),stroke:'none',opacity:.32,'data-trace':'second'}));
        } else {
          live.appendChild(el('path',{d:d(pts),fill:'none','stroke-width':4.2/s,'stroke-linecap':'round',
            stroke:edgeCol(st.edge),'data-trace':'second'}));
        }
      };
      let st0 = null;
      for (const pt of r) {
        const st = stOf(pt), k2 = `${st.skid ? 's' : 'e'}${st.edge}`;
        if (key === null) { key = k2; st0 = st; sub = [pt]; }
        else if (k2 !== key) { out(sub, st0); const keep = sub[sub.length - 1]; sub = [keep, pt]; key = k2; st0 = st; }
        else sub.push(pt);
      }
      out(sub, st0);
    }

    const T={x:Math.cos(p.th),y:Math.sin(p.th)}, Nv={x:-Math.sin(p.th),y:Math.cos(p.th)};
    const at=(t,n)=>({x:p.x+T.x*t*BS+Nv.x*n*BS, y:p.y+T.y*t*BS+Nv.y*n*BS});
    /* THE HIP HANGS OFF THE PATH'S OWN OFFSET, not off `pose.skate` — 20/09/2026.
       buildPath carries it, because it is held across the frames where nothing is on
       the ice and a single pose cannot say what was held. `pose.skate` places nothing
       now: it names the blade the tracing is drawn from, which is all it ever meant. */
    const hip = at(-(p.ot || 0), -(p.on || 0));
    const rel=(q)=>({x:hip.x+T.x*q.t*BS+Nv.x*q.n*BS, y:hip.y+T.y*q.t*BS+Nv.y*q.n*BS});

    const bar=(pos,yawDeg,halfCm,colour)=>{
      if (pose.turn) { const R = alongOf(pose, lateral(yawDeg)), h = halfCm * BS;
        const vx = (T.x*R[0] + Nv.x*R[1]) * h, vy = (T.y*R[0] + Nv.y*R[1]) * h;
        body.appendChild(el('line',{x1:pos.x-vx,y1:pos.y-vy,x2:pos.x+vx,y2:pos.y+vy,stroke:colour,'stroke-width':4/s,'stroke-linecap':'round'}));
        body.appendChild(el('circle',{cx:pos.x,cy:pos.y,r:2.6/s,fill:colour})); return; }
      const a=p.th - yawDeg*D2R;            // + yaw = anticlockwise on ice = −θ on screen
      const dx=Math.cos(a+Math.PI/2)*halfCm*BS, dy=Math.sin(a+Math.PI/2)*halfCm*BS;
      body.appendChild(el('line',{x1:pos.x-dx,y1:pos.y-dy,x2:pos.x+dx,y2:pos.y+dy,
        stroke:colour,'stroke-width':4/s,'stroke-linecap':'round'}));
      body.appendChild(el('circle',{cx:pos.x,cy:pos.y,r:2.6/s,fill:colour}));
    };

    // Overhead, depth is height: the raised foot is the nearer one, so it draws last.
    /* THE BODY FROM ABOVE — 19/12/2026, Martyn: the overhead view was still the stick figure
       when the side and rear had the body. With SHOW.body every part is an item at its
       height, painted lowest first, because from above the nearer thing is the higher one:
       boots, the legs as tapered capsules from the hip joints, the torso as the outline of
       the hips' and shoulders' cross-sections, the arms, and the head with its back shaded so
       it says which way the skater faces. Sizes are the profile views' own, in cm, at BS. */
    const BODY = !!SHOW.body, items = [];
    for(const which of ['L','R'].slice().sort((a,b)=>(pose[a].z||0)-(pose[b].z||0))){
      items.push({ z: pose[which].z || 0, paint: () => {
      /* "Is this foot on the ice", not "is this the skating foot". They were the
         same question until a pose could hold two blades; asking the old one here
         would draw the second blade of an Ina Bauer in free weight, in the free
         colour, and hide it entirely with the free-foot toggle off. Since a foot
         can also be on its pick, the answer is the contact itself rather than a
         boolean: three values, and the glyph reads them apart. */
      const contact = onIceOf(pose, which), down = contact != null;
      if(!SHOW.free && !down) return;
      const q=pose[which], pos=pinDrawn[idx]?.[which] ?? rel(q), B = inBody(pose);
      const kn0 = twoBone({t:0,n:0,z:pose.hipZ}, B[which], THIGH, SHIN, kneeFace(B, which));
      const bd0 = alongOf(pose, bootDir(B, which, kn0, B[which]));
      /* data-boot, data-foot and data-heading, on the same argument that put them
         on the profile glyphs: role, side and orientation are facts the renderer
         knows and the markup was throwing away. Nothing could read this glyph, so
         nothing could check it — and what it got wrong was the heading, which came
         from the horizontal part of a boot direction that can point straight down.
         tools/continuity.mjs reads it now. */
      const heading = (p.th - Math.atan2(-bd0[1], bd0[0]))*180/Math.PI;
      const g=el('g',{transform:`translate(${pos.x} ${pos.y}) rotate(${heading}) scale(${Math.min(1,1.05/s)})`,
        'data-boot':contact === 'blade' ? 'skating' : (contact || 'free'),
        'data-foot':which,'data-heading':heading.toFixed(2),
        'data-horiz':Math.hypot(bd0[0],bd0[1]).toFixed(4)});
      /* Each blade takes its OWN edge. On a two-foot pose the two differ by
         definition — one outside, one inside — and that difference is the whole
         of what the position is, so the top view is where it has to show. */
      g.appendChild(bootTop(edgeOf(pose, which), contact, which));
      body.appendChild(g);
      }});
    }

    if (BODY) {
      const W = cm => cm * BS;                                 // a size in cm, in tracing units
      const hull = pts => { const P = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
        const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
        const lo = [], up = [];
        for (const p2 of P) { while (lo.length > 1 && cr(lo[lo.length-2], lo[lo.length-1], p2) <= 0) lo.pop(); lo.push(p2); }
        for (const p2 of P.slice().reverse()) { while (up.length > 1 && cr(up[up.length-2], up[up.length-1], p2) <= 0) up.pop(); up.push(p2); }
        return lo.slice(0, -1).concat(up.slice(0, -1)); };
      const ring = (c, r) => Array.from({length: 16}, (_, i) => { const a = i / 16 * 2 * Math.PI;
        return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }; });
      const shape = (pts, fill, lw, attrs = {}) => body.appendChild(el('path', {
        d: `M ${hull(pts).map(q => `${q.x.toFixed(2)} ${q.y.toFixed(2)}`).join(' L ')} Z`,
        fill, stroke: LIMB, 'stroke-width': lw / s, 'stroke-linejoin': 'round', 'data-body': '', ...attrs }));
      const caps = (a, b, da, db, fill, lw, attrs) => shape([...ring(rel(a), W(da) / 2), ...ring(rel(b), W(db) / 2)], fill, lw, attrs);
      /* an ellipse across the body, w wide and d deep, turned to the yaw at its level */
      const oval = (c, yaw, w, d) => { if (pose.turn) { const R = alongOf(pose, lateral(yaw)), A = alongOf(pose, anterior(yaw));
          return Array.from({length: 20}, (_, i) => { const u = i / 20 * 2 * Math.PI, x = Math.cos(u) * w / 2, y = Math.sin(u) * d / 2;
            return rel({ t: c.t + R[0]*x + A[0]*y, n: c.n + R[1]*x + A[1]*y }); }); }
        const a = p.th - yaw * D2R, F = {x: Math.cos(a), y: Math.sin(a)}, L = {x: -F.y, y: F.x}, o = rel(c);
        return Array.from({length: 20}, (_, i) => { const u = i / 20 * 2 * Math.PI;
          return { x: o.x + L.x * Math.cos(u) * W(w) / 2 + F.x * Math.sin(u) * W(d) / 2,
                   y: o.y + L.y * Math.cos(u) * W(w) / 2 + F.y * Math.sin(u) * W(d) / 2 }; }); };
      const hipC = {t: 0, n: 0, z: pose.hipZ};
      /* legs: the same two-pass solve the profile views make, ending at the ankle */
      for (const which of ['L', 'R']) {
        const contact = onIceOf(pose, which); if (!SHOW.free && contact == null) continue;
        const B = inBody(pose), q = B[which];
        const kn0 = twoBone(hipC, q, THIGH, SHIN, kneeFace(B, which));
        const bd = bootDir(B, which, kn0, q);
        const ankB = ankleOf(B, which, bd, [kn0.t - q.t, kn0.n - q.n, kn0.z - q.z]);
        const kn = outOf(pose, twoBone(hipC, ankB, THIGH, SHIN, kneeFace(B, which))), ank = outOf(pose, ankB);
        const Rl = alongOf(pose, lateral(B.hipYaw)), side = which === 'L' ? -1 : 1;
        const hj = {t: Rl[0] * 9 * side, n: Rl[1] * 9 * side, z: pose.hipZ + Rl[2] * 9 * side};
        const lw = contact != null ? 2.3 : 1.4;
        items.push({ z: (hj.z + kn.z) / 2, paint: () => caps(hj, kn, 15, 10.5, 'var(--legs)', lw, {'data-leg': 'thigh', 'data-foot': which}) });
        items.push({ z: (kn.z + ank.z) / 2, paint: () => caps(kn, ank, 10.5, 6.5, 'var(--legs)', lw, {'data-leg': 'shin', 'data-foot': which}) });
      }
      /* the torso, from the hips' cross-section to the shoulders' */
      items.push({ z: (pose.hipZ + pose.sh.z) / 2, paint: () =>
        shape([...oval(hipC, inBody(pose).hipYaw, 30, 20), ...oval(pose.sh, inBody(pose).shYaw, 36, 21)], `var(--${OPTS.who === 'follow' ? 'top-b' : 'top'})`, 1.6, {'data-torso': ''}) });
      /* the top of the zip, from the neck to the front of the chest: which way the shoulders face */
      items.push({ z: pose.sh.z - 0.5, paint: () => { const A = alongOf(pose, anterior(inBody(pose).shYaw)), to = d => rel({t: pose.sh.t + A[0]*d, n: pose.sh.n + A[1]*d, z: pose.sh.z}), a = to(2), b = to(10);
        body.appendChild(el('line', {x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: LIMB, 'stroke-width': 1.8 / s, 'stroke-linecap': 'round', 'data-seam': 'zip'})); } });
      if (SHOW.arm) for (const [side, which] of [[-1, 'L'], [1, 'R']]) {
        const j = shoulderJoint(pose, side), hand = pose[which + 'H'];
        const eb = elbowAt(pose, side, which);
        items.push({ z: (j.z + eb.z) / 2, paint: () => caps(j, eb, 9, 7, `var(--${OPTS.who === 'follow' ? 'top-b' : 'top'})`, 1.4, {'data-arm': 'upper'}) });
        items.push({ z: (eb.z + hand.z) / 2, paint: () => caps(eb, hand, 7, 5.5, `var(--${OPTS.who === 'follow' ? 'top-b' : 'top'})`, 1.4, {'data-arm': 'fore'}) });
        items.push({ z: hand.z, paint: () => { const c = rel(hand); body.appendChild(el('circle', {cx: c.x, cy: c.y, r: W(7.5) / 2, fill: 'var(--body)', stroke: LIMB, 'stroke-width': 1.4 / s})); } });
      }
      /* the head, up the line of the upper back from the shoulders */
      const waist = pose.spine ?? {t: pose.sh.t / 2, n: pose.sh.n / 2, z: (pose.hipZ + pose.sh.z) / 2};
      const Q = {t: 2*waist.t - pose.sh.t/2, n: 2*waist.n - pose.sh.n/2, z: 2*waist.z - (pose.hipZ + pose.sh.z)/2};
      const up = unit([pose.sh.t - Q.t, pose.sh.n - Q.n, pose.sh.z - Q.z]);
      const headC = {t: pose.sh.t + up[0]*22, n: pose.sh.n + up[1]*22, z: pose.sh.z + up[2]*22};
      items.push({ z: headC.z, paint: () => {
        const c = rel(headC), r = W(21) / 2;
        /* Tipped over, the face may look up or down; from above it is the way it leans that shows. */
        const Fv = pose.turn && alongOf(pose, anterior(inBody(pose).shYaw)), a = Fv ? p.th + Math.atan2(Fv[1], Fv[0]) : p.th - pose.shYaw * D2R;
        const Lx = -Math.sin(a), Ly = Math.cos(a), f = v => v.toFixed(2);
        const A = alongOf(pose, anterior(inBody(pose).shYaw)), at = d => ({t: headC.t + A[0]*d, n: headC.n + A[1]*d, z: headC.z + A[2]*d});
        const nose = () => caps(at(8.5), at(13.4), 6.3, 3.2, 'var(--body)', 1.4, {'data-nose': ''});
        if (A[2] <= 0) nose();
        body.appendChild(el('circle', {cx: c.x, cy: c.y, r, fill: 'var(--body-shade)', 'data-head': ''}));
        /* the front half pale: from one side, round through the face, to the other */
        const p1 = `${f(c.x + Lx*r)} ${f(c.y + Ly*r)}`, p2 = `${f(c.x - Lx*r)} ${f(c.y - Ly*r)}`;
        const fx = c.x + Math.cos(a) * r, fy = c.y + Math.sin(a) * r;
        /* which way round reaches the face: the sign of the turn from p1 through the face */
        const sweep = ((fx - (c.x + Lx*r)) * (c.y - Ly*r - fy) - (fy - (c.y + Ly*r)) * (c.x - Lx*r - fx)) > 0 ? 1 : 0;
        body.appendChild(el('path', {d: `M ${p1} A ${f(r)} ${f(r)} 0 0 ${sweep} ${p2} Z`, fill: 'var(--body)', 'data-face': ''}));
        body.appendChild(el('circle', {cx: c.x, cy: c.y, r, fill: 'none', stroke: LIMB, 'stroke-width': 1.6 / s}));
        if (A[2] > 0) nose();
      }});
    }
    /* The hip and shoulder bars sit on the body at their own heights, so the head is drawn
       over the shoulder line as it is seen from above. */
    if (BODY && SHOW.lines) items.push({ z: pose.hipZ + 0.5, paint: () => bar(hip, inBody(pose).hipYaw, 17, 'var(--hip)') });
    if (BODY && SHOW.lines) items.push({ z: pose.sh.z + 0.5, paint: () => bar(rel(pose.sh), inBody(pose).shYaw, 21, 'var(--shoulder)') });
    for (const it of items.sort((a, b) => a.z - b.z)) it.paint();
    /* Arms belong here more than anywhere: seen from above, "out to the sides"
       is unambiguous, where a side view foreshortens them to nothing. */
    if(SHOW.arm && !BODY){
      for(const [side, which] of [[-1,'L'],[1,'R']]){
        const j = shoulderJoint(pose, side), hand = pose[which+'H'];
        const eb = elbowAt(pose, side, which);
        const a = rel(j), b = rel(eb), c = rel(hand);
        body.appendChild(el('path',{d:`M ${a.x} ${a.y} L ${b.x} ${b.y} L ${c.x} ${c.y}`,
          fill:'none',stroke:LIMB,'stroke-width':ARM_W/s,
          'stroke-linecap':'round','stroke-linejoin':'round'}));
        body.appendChild(el('circle',{cx:b.x,cy:b.y,r:2/s,fill:'var(--ice)',
          stroke:LIMB,'stroke-width':1.4/s}));
        body.appendChild(el('circle',{cx:c.x,cy:c.y,r:2.8/s,fill:LIMB}));
      }
    }
    if(SHOW.hip && !BODY) bar(hip, inBody(pose).hipYaw, 17, 'var(--hip)');
    if(SHOW.sh && !BODY)  bar(rel(pose.sh), inBody(pose).shYaw, 21, 'var(--shoulder)');
  };
}

/* The outline round a set of points, for a cross-section seen at any angle. */
const hullOf = pts => { const P = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), lo = [], up = [];
  for (const q of P) { while (lo.length > 1 && cr(lo[lo.length-2], lo[lo.length-1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of P.slice().reverse()) { while (up.length > 1 && cr(up[up.length-2], up[up.length-1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1)); };
/* TWO SHAPES DRAWN AS ONE — 23/12/2026, Martyn: the tops of the legs looked odd, each a tube
   with a round end outlined on top of the hips. A leg and the hips are one body, so neither
   draws the part of its outline that lies inside the other. This gives the dash pattern that
   leaves that part out: `pts` is the outline walked round, `other` the other shape, and only
   within `R` of the joint, so a thigh coming at the viewer keeps its own edge past the hip. */
const within = (q, P) => { let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if ((P[i].y > q.y) !== (P[j].y > q.y) && q.x < (P[j].x - P[i].x) * (q.y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c;
  return c; };
const joined = (pts, others) => {
  const runs = [];                                   // alternating drawn, left out, from the start
  let total = 0, any = false;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(L / 1.5));
    for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, q = {x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u};
      const hide = others.some(o => Math.hypot(q.x - o.at.x, q.y - o.at.y) < o.R && within(q, o.P));
      any ||= hide; total += L / n;
      if (!runs.length) runs.push(0);
      if (hide === (runs.length % 2 === 0)) runs[runs.length - 1] += L / n; else runs.push(L / n); } }
  if (!any) return {};
  /* Round ends close the hairline between the two outlines. A pattern may not open with a dash
     of nothing, though, which a round end draws as a dot: a start that is left out is moved to
     the end and the pattern slid along to meet it. */
  let slide = 0;
  if (runs[0] === 0) { slide = runs[1]; runs.splice(0, 2); if (runs.length % 2) runs.push(slide); else runs[runs.length - 1] += slide; }
  else { runs[runs.length - 1] += 5; if (runs.length % 2) runs.push(0); }
  if (!runs.length) return {};
  return {'stroke-dasharray': runs.map(v => v.toFixed(2)).join(' '), 'stroke-linecap': 'round', ...(slide ? {'stroke-dashoffset': (-slide).toFixed(2)} : {})}; };
/* A capsule's outline, walked the way `capsule` draws it: along, round the far end, back, round
   the near one. */
const capsuleRound = (a, b, ra, rb) => { const L = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6, t = Math.atan2(b.y - a.y, b.x - a.x);
  const end = (c, r, from) => Array.from({length: 25}, (_, i) => { const w = from - i / 24 * Math.PI; return {x: c.x + r * Math.cos(w), y: c.y + r * Math.sin(w)}; });
  /* from where the path starts, beside the near end: a dash pattern counts from there */
  return [{x: a.x + ra * Math.cos(t + Math.PI / 2), y: a.y + ra * Math.sin(t + Math.PI / 2)}, ...end(b, rb, t + Math.PI / 2), ...end(a, ra, t - Math.PI / 2)]; };
/* An elbow, solved standing up and turned with the body (rig-math.js, *a body tipped*). */
const elbowAt = (pose, side, which) => { const B = inBody(pose);
  return outOf(pose, twoBone(shoulderJoint(B, side), B[which + 'H'], UPPER, FORE, elbowFace(B, side))); };

/* ═══ views: side and rear (orthographic, cm) ════════════════ */
const profileScale = (mode, maxZ, ground) => Math.min(mode === 'side' ? 1.45 : 1.65, (ground - 22) / Math.max(60, maxZ));
/* EACH VIEW AS WIDE AS ITS MOVE — 23/12/2026, Martyn: make the skater bigger. Both views were
   430 units wide whatever was in them, so an upright skater stood in a card two thirds empty.
   The width is now what the move reaches, the same for both views so their cards match, and
   never under 270, which is a metre either side of the hips and clears any knee or elbow. */
const VW_MIN = 270, VW_MAX = 430;
const reachWidth = (frames, maxZ) => Math.max(...['side', 'rear'].map(mode => {
  const k = mode === 'side' ? 't' : 'n';
  const ext = frames.reduce((hi, f) => { const p = f.cam;
    return Math.max(hi, Math.abs(p.L[k]) + 20, Math.abs(p.R[k]) + 20, Math.abs(p.LH[k]) + 8, Math.abs(p.RH[k]) + 8, Math.abs(p.sh[k]) + 38); }, 0);
  return Math.min(VW_MAX, Math.max(VW_MIN, Math.ceil(2 * (ext * profileScale(mode, maxZ, 270) + 10))));
}));
let profileCount = 0;
function viewProfile(svg, mode, SHOW, maxZ = 190, ASYM = false, OPTS = {}){   // mode 'side' | 'rear'
  /* One id per painter, for the head's clip path: several rigs can share a page, and a
     clip path is found by id across the whole document. */
  const uid = ++profileCount;
  // the rear view only needs ±1.5 m of width, so it can afford to zoom in
  const VW=OPTS.vw ?? 430, VH=OPTS.vh ?? 310, GROUND=VH-40;   // OPTS.vh: a pair scene's shorter card
  /* Fit the whole skater, at the tallest point of the move — the peak of a jump
     was pushing head and shoulders off the top of the card. Capped so a low move
     like a teapot does not blow up to fill the frame. */
  /* OPTS.scale (17/12/2026): a pair scene sets its own, wide enough for both skaters. */
  const S = OPTS.scale ?? profileScale(mode, maxZ, GROUND);
  svg.setAttribute('viewBox',`0 0 ${VW} ${VH}`);
  return frame => {
    const {p, dist} = frame, pose0 = frame.cam ?? frame.pose;
    svg.textContent='';
    /* MORE THAN ONE SKATER — 17/12/2026, docs/spec-pairs.md. `g` is where a painter draws,
       and a second skater is the first one's drawing moved along the view: so `g` is
       swapped for a translated group around each of that skater's items as they paint,
       and every item from every skater goes into ONE sorted list, so an arm behind the
       other skater is drawn behind them by the same rule that orders one skater's limbs.
       With one skater nothing is moved and nothing is swapped. */
    const root=el('g'); svg.appendChild(root); let g=root;
    const items = [], bars = [];
    let curDepth = 0;

    const win = mode==='side' ? 300 : 150;                 // half-width of view, cm
    const originX = VW/2;
    const H = z => GROUND - z*S;
    const X = mode==='side'
      ? (t => originX + (t - 0) * S)                       // along-track, hip centred
      : (n => originX + n * S);                            // across-track

    // ice + scale ticks
    /* data-ice, on the same argument that put data-boot on the boots: where the ice
       is is a fact this renderer knows, and a checker that cannot read it would have
       to keep its own copy of GROUND. tools/underice.mjs reads it. */
    g.appendChild(el('line',{x1:0,y1:GROUND,x2:VW,y2:GROUND,stroke:'var(--ink)',opacity:.45,'stroke-width':1.6,'data-ice':''}));
    if(mode==='side'){
      const step=50, off=((dist%step)+step)%step;
      for(let k=-win;k<=win;k+=step){
        const x=originX+(k-off)*S;
        if(x>4&&x<VW-4) g.appendChild(el('line',{x1:x,y1:GROUND,x2:x,y2:GROUND+7,stroke:'var(--ice-line)','stroke-width':2}));
      }
    } else {
      for(const k of [-100,-50,0,50,100]) if (X(k) > 4 && X(k) < VW - 4) g.appendChild(el('line',{x1:X(k),y1:GROUND,x2:X(k),y2:GROUND+ (k?5:9),
        stroke:'var(--ice-line)','stroke-width':2}));
      g.appendChild(el('line',{x1:originX,y1:20,x2:originX,y2:GROUND,stroke:'var(--ice-line)','stroke-width':1,'stroke-dasharray':'3 5'}));
    }

    const drawSkater = (pose, off = { x: 0, depth: 0 }) => {
    const firstItem = items.length;
    const ax = q => mode==='side' ? X(q.t) : X(q.n);
    const near = NEARER[mode];
    const hipPt = {x:originX, y:H(pose.hipZ)};
    const shPt  = {x:ax(pose.sh), y:H(pose.sh.z)};

    /* ═══ THE BODY — 17/12/2026 ═════════════════════════════════

       Martyn: build the stick figure out to a body, "without looking like a clone" of
       the flat vector people in coaching apps. Chosen with him: an inked figure, as if
       drawn on the notebook page, chalk on the board. Limbs are tapered capsules, a pale
       fill inside a pen line; the torso is a cross-section with depth, so it keeps its
       thickness side-on; a head with its back shaded shows which way the skater faces.
       No face, hair, skin or clothes.

       It is drawn from exactly the joints the stick figure is drawn from, in the same
       sorted list, so every depth claim the stick figure makes, the body makes too. Depth
       is carried by tone instead of a casing: the nearer limb in `--body`, the further in
       `--body-shade`. The stick figure stays one switch away (SHOW.body false), and is
       still what every checker that reads the drawing measures. */
    const BODY = !!SHOW.body;
    const rad = cm => cm * S / 2;                      // a diameter in cm, as a radius in px
    const P2 = q => ({x: ax(q), y: H(q.z)});
    /* A tapered capsule from a (radius ra) to b (radius rb), as one closed path. The
       ends are arcs about each joint, so two capsules meeting at a joint overlap in a
       round knuckle rather than a notch. */
    const capsule = (a, b, ra, rb, fill, lw, attrs = {}) => {
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1e-6;
      const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      const f = v => v.toFixed(2);
      const a1 = [a.x + nx*ra, a.y + ny*ra], a2 = [a.x - nx*ra, a.y - ny*ra];
      const b1 = [b.x + nx*rb, b.y + ny*rb], b2 = [b.x - nx*rb, b.y - ny*rb];
      g.appendChild(el('path',{d:`M ${f(a1[0])} ${f(a1[1])} L ${f(b1[0])} ${f(b1[1])} ` +
        `A ${f(rb)} ${f(rb)} 0 0 0 ${f(b2[0])} ${f(b2[1])} L ${f(a2[0])} ${f(a2[1])} ` +
        `A ${f(ra)} ${f(ra)} 0 0 0 ${f(a1[0])} ${f(a1[1])} Z`,
        fill, stroke:LIMB, 'stroke-width':lw, 'stroke-linejoin':'round',
        'data-depth':curDepth.toFixed(2), 'data-body':'', ...attrs}));
    };
    /* Where each hip joint is: the pelvis is drawn with width, so the thighs leave it from
       its sides. The legs' own geometry is still solved from the hip centre, as the rig
       always has; 9 cm is far less than a thigh, so the knee does not move visibly. */
    const HIP_HALF = 9;
    const hipJoint = side => { const R = alongOf(pose, lateral(inBody(pose).hipYaw));
      return {t: R[0]*HIP_HALF*side, n: R[1]*HIP_HALF*side, z: pose.hipZ + R[2]*HIP_HALF*side}; };
    const fillOf = (nearer, kit = 'body') => nearer ? `var(--${kit})` : `var(--${kit}-shade)`;
    /* The far limb's shade comes in along it, from the colour of the body it leaves. */
    const fadeTo = (id, a, b, kit) => { const gr = el('linearGradient', {id, gradientUnits:'userSpaceOnUse',
        x1:a.x.toFixed(2), y1:a.y.toFixed(2), x2:b.x.toFixed(2), y2:b.y.toFixed(2)});
      gr.appendChild(el('stop', {offset:0.12, 'stop-color':fillOf(true, kit)}));
      gr.appendChild(el('stop', {offset:0.6, 'stop-color':fillOf(false, kit)}));
      g.appendChild(gr); return `url(#${id})`; };
    /* The hips' outline and the two thighs', filled in below and read when they paint. */
    const top = off.who === 'follow' ? 'top-b' : 'top';
    const join = {torso: null, thighs: [], chest: null, arms: []};
    /* SHOULDERS THAT ARE DOWN — 23/12/2026, Martyn: the skater should not look hunched. The arms
       hung from the very top of a flat-topped chest, so a round shoulder stood up either side
       of the neck, a shrug in every pose. They are drawn from DROP cm further down the back,
       the chest slopes up to the neck above them, and the elbow and hand stay where they were. */
    const DROP = 6.5;
    const upTop = (() => { const w = pose.spine ?? {t: pose.sh.t/2, n: pose.sh.n/2, z: (pose.hipZ + pose.sh.z)/2};
      return unit([pose.sh.t - 2*w.t + pose.sh.t/2, pose.sh.n - 2*w.n + pose.sh.n/2, pose.sh.z - 2*w.z + (pose.hipZ + pose.sh.z)/2]); })();
    const dropped = q => ({t: q.t - upTop[0]*DROP, n: q.n - upTop[1]*DROP, z: q.z - upTop[2]*DROP});

    /* ═══ ONE sorted list, one granularity ═════════════════════

       Draw order IS the depth claim, so it is made in a single place against a
       single expression. This used to be a fixed stack: legs sorted by NEARER,
       then the torso, then both arms in L,R order. Arms were therefore last
       unconditionally — an arm behind the chest drew in front of it, and the
       further arm drew over the nearer one whenever L happened to be the far
       side. Depth was not absent from the arms; it was asserted, and asserted
       wrongly about half the time by construction.

       Everything splits at its middle joint — arms at the elbow, torso at the
       waist, legs at the knee — because a limb ordered as one piece gets one end
       of it wrong the moment anything passes between its ends. An upper arm can
       be behind the chest while the forearm is in front of it, and no single
       ordering of the whole arm can say both. The legs were split on measurement
       rather than argument: over 2,010 samples the knee and the blade straddle
       the torso's depth in 227 of them.

       An item is {part, depth, paint}; paint receives whether it is the first
       thing drawn, because casing belongs to whatever is in front of something
       and the furthest thing is in front of nothing. */

    /* The sorted value, emitted onto every segment it paints. It is the one
       thing items.sort() consumes and was the one thing the markup threw away —
       the same argument that put data-limb on the legs. Without it a checker
       cannot ask the question this exists to answer: is the drawn order
       consistent with the stated camera? */

    /* CASING, retracted rather than suppressed.

       Every segment in front of something gets a halo — that is the whole
       channel. The complication is that a limb is now two segments meeting at a
       joint, and a casing is wider than the stroke it protects, so the
       second-drawn half's casing paints over the first half's stroke and cuts a
       notch into a line that is continuous.

       The first attempt suppressed a casing when its sibling happened to sort
       next to it. That was wrong in a way worth recording: the two halves of a
       limb are usually contiguous in depth, so the second half of nearly every
       limb lost its halo, and whether a segment got one at all depended on what
       unrelated item happened to sort between it and its sibling.

       So the casing is retracted from its own internal joint by its own
       half-width and stops there. The stroke still runs to the joint, so the
       limb is unbroken; only the halo stops short, which is what a technical
       illustrator does at an elbow. The invariant is casings = segments − 1. */
    const shorten = (a, b, byA, byB) => {
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const ux = dx / L, uy = dy / L;
      const room = Math.max(0, (L - byA - byB) / L);        // never invert a short segment
      return [{x: a.x + ux*byA*room, y: a.y + uy*byA*room},
              {x: b.x - ux*byB*room, y: b.y - uy*byB*room}];
    };
    const seg = (a, b, col, wid, attrs = {}, retract = [0, 0]) => cased => {
      if(cased){
        const [ca, cb] = shorten(a, b, retract[0], retract[1]);
        g.appendChild(el('path',{d:`M ${ca.x} ${ca.y} L ${cb.x} ${cb.y}`,fill:'none',
          stroke:'var(--ice)','stroke-width':wid+CASE,'stroke-linecap':'round',
          'stroke-linejoin':'round','data-casing':''}));
      }
      g.appendChild(el('path',{d:`M ${a.x} ${a.y} L ${b.x} ${b.y}`,fill:'none',stroke:col,
        'stroke-width':wid,'stroke-linecap':'round','stroke-linejoin':'round',
        'data-depth':curDepth.toFixed(2), ...attrs}));
    };
    /* Retraction at an internal joint: the casing's own half-width, so its round
       cap ends where the joint is instead of past it. */
    const back = wid => (wid + CASE) / 2;

    /* ─── legs ──────────────────────────────────────────────── */
    /* Both segments keep data-limb, so ink.mjs still reads role off the DOM.
       They carry identical width and colour, so its measurement is unchanged —
       it now finds two elements per role rather than one and records the same
       value either way. */
    /* WHICH LEG IS NEARER is read off the whole leg, hip joint and foot together (21/12/2026).
       Read off the foot alone, two feet level along the camera's line, as the Ina Bauer's are
       from behind, swapped near and far on the spline's last decimal and the shading flickered
       frame to frame. The hip joints are half a pelvis apart and settle it. */
    const legNear = w => near(pose[w]) + near(hipJoint(w === 'L' ? -1 : 1));
    const byDepth = ['L','R'].slice().sort((a,b)=>legNear(a)-legNear(b));
    for(const which of byDepth){
      /* `skating` here has always meant "drawn as a blade on the ice" — heavier
         stroke, edge colour, a rockered blade under it, an edge dot. That is a
         property of being ON THE ICE, not of being the reference blade — and since
         30/08/2026 it is TWO properties, because a picked foot is on the ice and
         has no edge. `planted` carries the weight, `bladed` carries the edge. */
      const contact = onIceOf(pose, which);            // 'blade' | 'pick' | null
      const onIce = contact != null, skating = contact === 'blade';
      const edge = edgeOf(pose, which);
      if(!SHOW.free && !onIce) continue;
      const q=pose[which], B = inBody(pose), qB = B[which];
      // two passes: the boot direction needs a shin, the shin needs an ankle
      const kn0 = twoBone({t:0,n:0,z:pose.hipZ}, qB, THIGH, SHIN, kneeFace(B, which));
      const bdB = bootDir(B, which, kn0, qB), bd = alongOf(pose, bdB);
      const ankB = ankleOf(B, which, bdB, [kn0.t - qB.t, kn0.n - qB.n, kn0.z - qB.z]), ank = outOf(pose, ankB);
      const kn  = outOf(pose, twoBone({t:0,n:0,z:pose.hipZ}, ankB, THIGH, SHIN, kneeFace(B, which)));
      const pt  = {x:ax(ank), y:H(ank.z)};                 // the leg ends at the ankle
      const kp  = {x:ax(kn), y:H(kn.z)};
      const bootPt = {x:ax(q), y:H(q.z)};                  // the boot sits on the blade
      const wid = onIce ? LIMB_W.skating : LIMB_W.free;
      const role = skating ? 'skating' : (contact || 'free');

      /* The boot's frame in this view is two directions rather than an angle:
         where the toe points, and which way is up out of the boot. Deriving the
         second from world up worked only while the foot hung below the knee —
         raise it, as a spiral does, and the shin entered through the sole. */
      const vx = v => mode === 'side' ? v[0] : v[1];

      let tx = vx(bd), ty = -bd[2];
      const prof = Math.hypot(tx, ty) || 1e-6;
      tx /= prof; ty /= prof;

      /* Up out of the boot: taken from the ANKLE, in 3D, once.

         ankleOf places the ankle along this very axis, so taking the boot's own
         direction back off the ankle returns the axis the boot was built about —
         and the leg is drawn ending at that ankle, so the boot's opening faces
         exactly where the shin goes into it. Deriving it from the knee instead
         used the second-pass knee, one iteration past the one the ankle sits on:
         up to 11.4 deg apart on the waltz jump, with the drawn shin then entering
         the drawn boot off-centre.

         It used to be built in the VIEW as well — project the leg, then subtract
         the projected boot direction — and a 2D subtraction standing in for a 3D
         one degenerates whenever the two projections line up. End-on that is every
         frame by construction, because that branch runs precisely when the boot
         points at the camera and the vector being removed is near-zero noise: it
         annihilated the up-axis's vertical part, roll collapsed to +/-90 deg with
         the side decided by the sign of the pitch, and the boot was drawn lying on
         the ice in every rear view in the guide. 1102 of 1828 glyphs past 60 deg
         of roll; the extended edge every frame of 379, spanning -90.0 to -91.7.

         One vector, in 3D, projected like everything else. The side-on branch
         still squares it against the boot direction in the view; that is a
         separate, measured problem, flagged where it happens. */
      const toAnkle = [ank.t - q.t, ank.n - q.n, ank.z - q.z];
      const f3 = unit(bd);
      const dd = toAnkle[0]*f3[0] + toAnkle[1]*f3[1] + toAnkle[2]*f3[2];
      const u3 = unit([toAnkle[0]-dd*f3[0], toAnkle[1]-dd*f3[1], toAnkle[2]-dd*f3[2]]);
      let ux = vx(u3), uy = -u3[2];
      const ul = Math.hypot(ux, uy) || 1;
      ux /= ul; uy /= ul;

      /* THE BOOT HAS THREE AXES AND THERE ARE THREE GLYPHS — 30/08/2026.

         The choice between them used to be `prof >= endo`: is more of the boot in
         the view plane, or pointing at the camera. That is a two-way test over a
         three-way question, and it never asked the one that matters, because
         `prof` adds the lateral and the vertical parts together. A boot with NO
         lateral component at all still scores high on it through its vertical
         part, and gets drawn in profile — a picture of the boot from the one
         direction it is least being seen from.

         Martyn found it on the waltz jump's rear view. The free boot points about
         45 degrees down and 45 along the track, so of its three axes the one most
         nearly aimed at the camera is its UP axis, every time: 0.72 to 0.76,
         against 0.64 to 0.68 for its length and 0.08 to 0.14 for its width. A boot
         whose up-axis faces you is a boot seen from above its own opening, which
         `docs/model.md` has recorded as having no glyph since Session 06.

         It had one all along. `bootTop` is the plan view and has been drawn by the
         top-down view since the first session; the profile views simply could not
         reach for it. So the rule is now the honest one — the boot's axes are
         orthonormal, so their three camera components square to one, and the glyph
         to draw is the view down whichever axis is most aligned with the camera:

           length at the camera  -> bootEnd,  a cross-section
           width  at the camera  -> bootSide, a profile
           up     at the camera  -> bootTop,  a plan

         Each is then foreshortened by how much of it is left in the view plane,
         which is what the old `p2` and `endo` scalings were already doing. */
      const latL = cross(f3, u3);              // the skater's left: forward x up
      const camOf = v => mode === 'side' ? v[1] : -v[0];     // + = toward the viewer
      const camF = camOf(f3), camU = camOf(u3), camL = camOf(latL);
      const aF = Math.abs(camF), aU = Math.abs(camU), aL = Math.abs(camL);
      const glyph = aF >= aU && aF >= aL ? 'end' : (aU >= aL ? 'plan' : 'side');

      /* How much of the boot points at the camera — same axis and same sign as
         NEARER above, so a toe drawn coming at you and a limb drawn in front are
         the same claim, made once. */
      const toward = mode === 'side' ? bd[1] : -bd[0];
      const endo = Math.abs(toward);
      const facing = (Math.sign(toward) || 1);            // +1 = toe toward viewer
      const along = contactAlongOf(pose, which, bd);

      /* Two items, ordered independently. The knee circle and the boot travel
         with the shin, because both are attached to it. */
      const hipD = near({t:0, n:0}), kneeD = near(kn), ankD = near(ank);

      /* In the body the weight-bearing leg carries the heavier pen line, as the stick
         figure gave it the heavier stroke: weight still says which leg bears the skater. */
      const nearerLeg = which === byDepth[1], bodyLw = onIce ? 2.3 : 1.4;
      const jp0 = P2(hipJoint(which === 'L' ? -1 : 1)), round = capsuleRound(jp0, kp, rad(15), rad(10.5));
      /* As far as the join reaches: 15 cm, less as the thigh points at the viewer. */
      const R = 15 * S * Math.min(1, Math.hypot(kp.x - jp0.x, kp.y - jp0.y) / (THIGH * S * 0.8));
      join.thighs.push({P: round, at: jp0, R});
      /* THE KNEE, joined the same way: two round ends one on the other left a ring and a loose arc.
         Each other's outline a shade slimmer, so the round they share is drawn and not argued over;
         and less of it as either half points at the viewer, where the ring is all that says knee. */
      const bend = (a, j, b, La, Lb) => 9 * S * Math.min(1, Math.hypot(a.x - j.x, a.y - j.y) / (La * S * 0.6), Math.hypot(b.x - j.x, b.y - j.y) / (Lb * S * 0.6));
      const Rk = bend(jp0, kp, pt, THIGH, SHIN), shinRound = capsuleRound(kp, pt, rad(10.5), rad(6.5));
      const shinSlim = {P: capsuleRound(kp, pt, rad(10), rad(6)), at: kp, R: Rk}, thighSlim = {P: capsuleRound(jp0, kp, rad(14.5), rad(10)), at: kp, R: Rk};
      items.push({part:'leg'+which, depth:(hipD + kneeD)/2, paint: cased => {
        if (BODY) {
          let fill = fillOf(nearerLeg, 'legs');
          /* The far leg's shade comes in down the thigh, from the colour of the hips. */
          if (!nearerLeg) {
            fill = fadeTo(`thigh-${uid}-${off.who ?? 'one'}`, jp0, kp, 'legs');
          }
          capsule(jp0, kp, rad(15), rad(10.5), fill, bodyLw, {'data-limb':role,'data-leg':'thigh',
            ...joined(round, [{P: join.torso, at: jp0, R}, shinSlim])});
        }
        else seg(hipPt, kp, LIMB, wid, {'data-limb':role,'data-leg':'thigh'}, [0, back(wid)])(cased && SHOW.free);
      }});

      items.push({part:'leg'+which, depth:(kneeD + ankD)/2, paint: cased => {
        if (BODY) capsule(kp, pt, rad(10.5), rad(6.5), fillOf(nearerLeg, 'legs'), bodyLw, {'data-limb':role,'data-leg':'shin', ...joined(shinRound, [thighSlim])});
        else {
          seg(kp, pt, LIMB, wid, {'data-limb':role,'data-leg':'shin'}, [back(wid), 0])(cased && SHOW.free);
          g.appendChild(el('circle',{cx:kp.x,cy:kp.y,r:wid*0.62,fill:'var(--ice)',
            stroke:LIMB,'stroke-width':onIce?2.2:1.7}));
        }
        /* The knee is the contact when it is on the ice (rig-math.js, *a body on the ice*):
           ringed where it touches, the way a blade is ringed at its contact. */
        if (contact === 'knee' && mode !== 'top')
          g.appendChild(el('circle',{cx:kp.x,cy:H(0),r:3.2,fill:'none',stroke:'var(--ink)',
            'stroke-width':1.3,opacity:.85,'data-contact':'knee'}));

        /* data-boot and data-foot for tools/boot.mjs, on the same argument that
           put data-limb on the legs: role and side are facts the renderer knows
           and the markup was throwing away. */
        const holder = el('g',{transform:`translate(${bootPt.x} ${bootPt.y}) scale(${S})`,
          'data-boot':role,'data-foot':which});
        if(glyph === 'plan'){
          /* A PLAN VIEW, seen down the boot's own up-axis. Its length and its width
             are both in the view plane, so the 2x2 is built from those two projected
             directions and carries its own foreshortening — no normalising, because
             the shortening IS the information. Both columns come from 3D axes that
             are orthogonal by construction, so this one cannot go singular the way
             the side-on branch can.

             camU > 0 means the cuff opening faces the viewer and we are looking into
             the top of the boot; camU < 0 means the sole is toward us, which is a
             different picture and not a mirrored one — see bootSole. The sign on the
             lateral column mirrors the frame either way, so the toe and the skater's
             left stay on the correct hand. */
          const px = vx(f3), py = -f3[2];
          const qx = vx(latL) * Math.sign(camU || 1), qy = -latL[2] * Math.sign(camU || 1);
          /* THE PLAN GLYPH PIVOTS ABOUT THE CONTACT TOO — 30/08/2026. bootSide has
             always shifted itself so that whatever part of the blade is touching sits
             at the origin, because the origin is placed on the ice. The plan branch
             never did, and never needed to: a skating boot cannot reach this glyph
             (its up-axis points up, never at a camera beside or behind the skater)
             and a free boot has no contact point to pivot about, so `along` was zero
             every time this ran. A PICK is the first boot that is both plan-drawn and
             touching, and without the shift the plan view drew the whole footprint
             centred on the ice — half the boot underneath it, in the rear view of the
             only pose that has one. Carried in the matrix's own translation rather
             than a wrapping group, and written as a bare 0 where there is nothing to
             shift, so every frame that existed before today draws byte-identically to
             what it did — checked as one hash over 189 standalone frames of nine
             moves, before the change and after it. */
          const e = px * -along, f = py * -along;
          const gt = el('g',{transform:
            `matrix(${px.toFixed(4)} ${py.toFixed(4)} ${(-qx).toFixed(4)} ${(-qy).toFixed(4)} ` +
            `${e ? e.toFixed(4) : 0} ${f ? f.toFixed(4) : 0})`,
            'data-plan':(camU > 0 ? 'top' : 'sole'),'data-fore':Math.hypot(px,py).toFixed(3)});
          gt.appendChild((camU > 0 ? bootTop : bootSole)(edge, contact, which));
          holder.appendChild(gt);
        } else if(glyph === 'side'){
          /* A KNOWN FUDGE, measured on 29/08/2026 and deliberately left standing.
             The two columns here are two projected 3D axes, so where they project
             onto nearly the same screen line the matrix goes singular and the glyph
             collapses to a stroke. That is not a rare frame: in the rear view a free
             boot's up-axis points near the camera in 263 of 263 extended-edge frames,
             100 of 100 teapot frames, 69 of those inside 5 degrees.

             Squaring the up-axis against the boot's direction IN THE VIEW keeps a
             legible glyph, at the price of drawing a boot that is not the boot in
             the model. Neither is right. What those frames actually hold is a boot
             seen from above its own opening, and this file has no glyph for that —
             which is a design call, not a renderer one. Written up in the Session 06
             handoff. Squaring the projection kills the boot-direction component
             either way, so this is very nearly the drawing that was always here:
             unchanged on every side-on skating glyph in the repo, and inside 1.3
             deg on all but seventy-five free ones.

             End-on, the same squaring was catastrophic rather than approximate —
             see the branch below. */
          let sx = ux, sy = uy;
          const dp = sx * tx + sy * ty;
          sx -= dp * tx; sy -= dp * ty;
          const sl = Math.hypot(sx, sy) || 1;
          sx /= sl; sy /= sl;
          const p2 = Math.max(prof, 0.12);
          const gp = el('g',{transform:
            `matrix(${(tx*p2).toFixed(4)} ${(ty*p2).toFixed(4)} ${(-sx).toFixed(4)} ${(-sy).toFixed(4)} 0 0)`});
          gp.appendChild(bootSide(edge, contact, along, which, !!(pose[which] && pose[which].release)));
          holder.appendChild(gp);
        } else {
          /* End-on the glyph is a CROSS-SECTION: what it rolls with is the boot's
             up-axis and nothing else. The one thing that hid the old collapse is a
             skating pitch authored as exactly 0 — that makes the vector the old code
             removed exactly zero and the subtraction a no-op. The spiral and the
             teapot are authored that way, which is why the element the standing rule
             says to shoot first is the one element that cannot show this. */
          const roll = Math.atan2(ux, -uy) * 180 / Math.PI;

          /* Which side of the glyph the edge dot falls on: the boot's own lateral
             axis, seen through this view. latL is the skater's left — facing +t
             their right is +n, so left = forward x up. Hoisted above, because the
             three-way glyph choice needs it too and two copies of one axis is
             exactly the thing this file does not keep. */
          // glyph-local x maps to screen x through the roll, hence the cosine
          const dotSide = Math.sign(vx(latL) * Math.cos(roll * D2R)) || 1;

          const ge = el('g',{transform:`rotate(${roll.toFixed(2)}) scale(${Math.max(endo,0.12).toFixed(3)} 1)`,
            'data-roll':roll.toFixed(2)});
          ge.appendChild(bootEnd(edge, contact, which, facing, dotSide));
          holder.appendChild(ge);
        }
        g.appendChild(holder);
      }});
    }

    /* ─── torso, split at the waist ─────────────────────────── */
    /* Same argument one level up: the torso spans hip to shoulder, so ordering it
       as a single piece gets one end wrong the moment an arm passes it. An arm can
       be behind the chest and in front of the hips; one segment cannot say that. */
    const waist = pose.spine ?? {t: pose.sh.t/2, n: pose.sh.n/2, z: (pose.hipZ + pose.sh.z)/2};
    const waistPt = {x:ax(waist), y:H(waist.z)};
    const hipD = near({t:0,n:0}), shD = near(pose.sh), waistD = near(waist);
    if (BODY) {
      /* THE TORSO AS A CROSS-SECTION WITH DEPTH. At each level up the spine it is an
         ellipse, wide across and shallower front to back, turned by the yaw at that level
         (the hips' at the bottom, the shoulders' at the top). What the view sees of it is
         that ellipse's extent across the screen, so a skater side-on keeps a body's
         thickness and one square to the camera shows the shoulders' full width. */
      const sx = mode === 'side' ? 0 : 1;            // which of t, n is screen x
      const extent = (yaw, wide, deep) => {
        const R = lateral(yaw), A = anterior(yaw);
        return Math.hypot(R[sx] * wide / 2, A[sx] * deep / 2) * S;
      };
      const yawAt = f => pose.hipYaw + (pose.shYaw - pose.hipYaw) * f;
      /* level: fraction up from hip to shoulder, width and depth in cm */
      /* 33 at the hips, the width of two thighs side by side, so the legs carry on its line. */
      const LV = [[-0.08, 33, 20], [0.5, 25, 17], [0.82, 36, 20], [0.92, 35, 19], [0.98, 31, 17], [1.04, 13, 12]];
      /* ONE CURVE THROUGH THE WAIST — 19/12/2026. The spine was two straight halves, hip to
         waist and waist to shoulders, so a layback bent at one point like a hinge. It is now
         the quadratic through all three (control 2·waist − (hip + shoulders)/2), which passes
         through the waist at f = 0.5 and is the same straight line as before for any pose
         that names no spine. The outline is sampled densely along it so the bend reads as a
         curve; width and depth go on interpolating between the four levels above. */
      const hip3 = {t: 0, n: 0, z: pose.hipZ}, sh3 = pose.sh;
      const Q = {t: 2*waist.t - (hip3.t + sh3.t)/2, n: 2*waist.n - (hip3.n + sh3.n)/2, z: 2*waist.z - (hip3.z + sh3.z)/2};
      const curve = f => { const a = (1-f)*(1-f), b = 2*f*(1-f), c = f*f;
        return {t: a*hip3.t + b*Q.t + c*sh3.t, n: a*hip3.n + b*Q.n + c*sh3.n, z: a*hip3.z + b*Q.z + c*sh3.z}; };
      const dims = f => { let i = 0; while (i < LV.length - 2 && f > LV[i+1][0]) i++;
        const [f0, w0, d0] = LV[i], [f1, w1, d1] = LV[i+1], u = Math.min(1, Math.max(0, (f - f0) / (f1 - f0)));
        return [f, w0 + (w1 - w0)*u, d0 + (d1 - d0)*u]; };
      const at = ([f, w, d]) => {
        const c = curve(f), cp = P2(c), e = extent(yawAt(Math.max(0, f)), w, d);
        /* perpendicular to the spine as drawn, so a leaning torso stays a torso */
        const g0 = Math.min(Math.max(f, 0) , 0.98), pa = P2(curve(g0)), pb = P2(curve(g0 + 0.02));
        const dx = pb.x - pa.x, dy = pb.y - pa.y, L = Math.hypot(dx, dy) || 1;
        return { l: {x: cp.x - dy / L * -e, y: cp.y + dx / L * -e}, r: {x: cp.x + dy / L * -e, y: cp.y - dx / L * -e} };
      };
      /* The halves overlap at the waist, so each one's edge there lies inside the other and
         neither draws it. */
      const LOWER = [-0.08, 0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.56].map(dims);
      const UPPER = [0.44, 0.5, 0.6, 0.7, 0.77, 0.82, 0.87, 0.92, 0.95, 0.98, 1.01, 1.04].map(dims);
      const ring = lv => { const pts = lv.map(at); const f = v => v.toFixed(2);
        return `M ${pts.map(p => `${f(p.l.x)} ${f(p.l.y)}`).join(' L ')} L ` +
          `${pts.slice().reverse().map(p => `${f(p.r.x)} ${f(p.r.y)}`).join(' L ')} Z`; };
      /* TIPPED OVER, a cross-section is a disc at any angle to the camera, so the outline is
         the hull of the discs as seen, which is right even looking up the length of the body. */
      const discs = lv => { const f2 = v => v.toFixed(2), pts = [];
        for (const [f, w, d] of lv) { const c = curve(f), yaw = inBody(pose).hipYaw + (inBody(pose).shYaw - inBody(pose).hipYaw) * Math.max(0, f);
          const R = alongOf(pose, lateral(yaw)), A = alongOf(pose, anterior(yaw));
          for (let i = 0; i < 20; i++) { const u = i / 10 * Math.PI, x = Math.cos(u) * w / 2, y = Math.sin(u) * d / 2;
            pts.push(P2({ t: c.t + R[0]*x + A[0]*y, n: c.n + R[1]*x + A[1]*y, z: c.z + R[2]*x + A[2]*y })); } }
        return `M ${hullOf(pts).map(q => `${f2(q.x)} ${f2(q.y)}`).join(' L ')} Z`; };
      const pathPts = d => d.slice(2, -2).split(' L ').map(s => { const [x, y] = s.split(' ').map(Number); return {x, y}; });
      const lowerD = pose.turn ? discs(LOWER) : ring(LOWER);
      join.torso = pathPts(lowerD);
      const upperD = pose.turn ? discs(UPPER) : ring(UPPER);
      join.chest = pathPts(upperD);
      /* WHAT IT WEARS, AND WHERE THE TWIST SHOWS — 23/12/2026, Martyn: the two lines left from the stick
         figure look odd on a body, and without them it is naked and its twist undefined. So a plain
         top and trousers, and a zip. The zip lies on the front of the body from hem to neck, at the
         hips' turn at the bottom and the shoulders' at the top, so it bends as far as the body is
         wound; a fainter seam runs down the back. Whichever faces the viewer is drawn. */
      const HEM = 0.21;          // above the round top of either thigh, which is trousers too
      const seam = (front, from, to) => {
        const q = [], sign = front ? 1 : -1;
        for (let i = 0; i <= 12; i++) { const f = from + (to - from) * i / 12, A = alongOf(pose, anterior(inBody(pose).hipYaw + (inBody(pose).shYaw - inBody(pose).hipYaw) * Math.max(0, Math.min(1, f))));
          const d = dims(f)[2] / 2 * sign, c = curve(f), facing = (mode === 'side' ? A[1] : -A[0]) * sign;
          q.push({...P2({t: c.t + A[0]*d, n: c.n + A[1]*d, z: c.z + A[2]*d}), facing}); }
        for (let i = 0; i < 12; i++) { const a = q[i], b = q[i + 1], see = Math.min(1, Math.max(0, ((a.facing + b.facing) / 2 - 0.04) / 0.2));
          if (see > 0) g.appendChild(el('path', {d: `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} L ${b.x.toFixed(2)} ${b.y.toFixed(2)}`, fill: 'none', stroke: LIMB,
            'stroke-width': front ? 1.8 : 1, opacity: (see * (front ? 1 : 0.45)).toFixed(2), 'data-seam': front ? 'zip' : 'back'})); }
        /* the pull, near the top, so the front reads as a zip and not as a crease */
        const z = q[12]; if (front && to > 0.9 && z.facing > 0.15) g.appendChild(el('circle', {cx: q[11].x, cy: q[11].y, r: 1.9, fill: LIMB, 'data-seam': 'pull'}));
      };
      /* The cut across the waist, as a band a little wider than the body: each half leaves out what is
         in the band and the other half, which runs past it, draws the sides there. Tipped over, the
         cut is a disc and not a line, so it is what falls inside the other half, a shade slimmer. */
      const band = f0 => { const a = at(dims(f0 - 0.02)), b = at(dims(f0 + 0.02)), out = (p, q) => ({x: p.x + (p.x - q.x) * 0.2, y: p.y + (p.y - q.y) * 0.2});
        return [out(a.l, a.r), out(b.l, b.r), out(b.r, b.l), out(a.r, a.l)]; };
      const cut = lv => ({at: waistPt, R: 24 * S, P: pose.turn ? pathPts(discs((lv === LOWER ? UPPER : LOWER).map(([f, w, d]) => [f, w * 0.93, d * 0.93]))) : band(lv === LOWER ? 0.56 : 0.44)});
      const torsoPart = (lv, which) => () => { torsoFill(lv, which);
        if (lv === LOWER) {
          /* the trousers, up to the hem, whose line dips as a band round a body does */
          const E = 'none', legs = {fill: 'var(--legs)', stroke: E, 'data-hem': ''};
          if (pose.turn) g.appendChild(el('path', {d: discs([-0.08, HEM].map(dims)), ...legs}));
          else { const a = at(dims(-0.08)), m = at(dims(0)), b = at(dims(HEM)), f = v => v.toFixed(2), dip = {x: (b.l.x + b.r.x) / 2 + (m.l.x - b.l.x + m.r.x - b.r.x) * 0.18, y: (b.l.y + b.r.y) / 2 + (m.l.y - b.l.y + m.r.y - b.r.y) * 0.18};
            const line = `${f(b.l.x)} ${f(b.l.y)} Q ${f(dip.x)} ${f(dip.y)} ${f(b.r.x)} ${f(b.r.y)}`;
            g.appendChild(el('path', {d: `M ${line} L ${f(m.r.x)} ${f(m.r.y)} L ${f(a.r.x)} ${f(a.r.y)} L ${f(a.l.x)} ${f(a.l.y)} L ${f(m.l.x)} ${f(m.l.y)} Z`, ...legs}));
            g.appendChild(el('path', {d: `M ${line}`, fill: 'none', stroke: LIMB, 'stroke-width': 1.2, 'data-hem': 'line'})); }
          /* the outline again over the colour, which came to its middle */
          g.appendChild(el('path', {d: lowerD, fill: 'none', stroke: LIMB, 'stroke-width': 1.6, 'stroke-linejoin': 'round', ...lowerJoin()}));
          seam(true, HEM - 0.02, 0.57); seam(false, HEM, 0.57);
        } else { seam(true, 0.43, 0.97); seam(false, 0.43, 0.97); } };
      const lowerJoin = () => joined(join.torso, [...join.thighs, cut(LOWER)]);
      const torsoFill = (lv, which) => g.appendChild(el('path',{d: lv === LOWER ? lowerD : upperD, fill:`var(--${top})`,
        ...(lv === LOWER ? lowerJoin() : joined(join.chest, [...join.arms, cut(UPPER)])), stroke:LIMB, 'stroke-width':1.6, 'stroke-linejoin':'round', 'data-torso':which, 'data-body':'',
        'data-depth':curDepth.toFixed(2)}));
      items.push({part:'torso', depth:(hipD + waistD)/2, paint: torsoPart(LOWER, 'lower')});
      items.push({part:'torso', depth:(waistD + shD)/2, paint: torsoPart(UPPER, 'upper')});

      /* THE HEAD, on a short neck up the line of the spine, with the back of it shaded
         so it says which way the skater faces. The head turns with the shoulders: the
         rig has no head of its own yet. */
      const up = unit([pose.sh.t - Q.t, pose.sh.n - Q.n, pose.sh.z - Q.z]);   // the upper back's line, the curve's tangent at the top
      const neckTop = {t: pose.sh.t + up[0]*9, n: pose.sh.n + up[1]*9, z: pose.sh.z + up[2]*9};
      const headC = {t: pose.sh.t + up[0]*22, n: pose.sh.n + up[1]*22, z: pose.sh.z + up[2]*22};
      items.push({part:'head', depth: shD + 0.01, paint: () => {
        capsule(shPt, P2(neckTop), rad(10), rad(8.5), 'var(--body)', 1.4, {'data-neck':'',
          ...joined(capsuleRound(shPt, P2(neckTop), rad(10), rad(8.5)), [{P: join.chest, at: shPt, R: 9 * S}])});
        const hc = P2(headC), r = rad(21);
        const A = alongOf(pose, anterior(inBody(pose).shYaw));
        /* Tipped over, the face also looks up or down: the ball is drawn facing right and
           turned in the picture to where the face points. */
        const inView = Math.hypot(A[sx], A[2]), fx = pose.turn ? 1 : A[sx];
        const lean = pose.turn && inView > 1e-6 ? Math.atan2(-A[2], A[sx]) * 180 / Math.PI : 0;
        const toward = mode === 'side' ? A[1] : -A[0];        // + = face toward the viewer
        /* The head as a ball whose front half is pale and back half shaded. The line
           between them is a great circle, which the view sees as an ellipse as tall as
           the head and |toward| as wide: face-on it is the whole head, side-on a half,
           from behind none of it. */
        /* A NOSE — 23/12/2026, Martyn: the shading alone left the ball hard to read. A small
           wedge, as on an artist's wooden figure, and nothing more: no eyes, mouth or hair, so
           the skater says which way it faces and nothing about who it is. Drawn under the ball,
           so from the side only the tip shows past the edge, and again over it, fading in as
           the face comes round to the viewer. The outline round its two ends, so that face-on
           it is one small round and not two. */
        const at = d => P2({t: headC.t + A[0]*d, n: headC.n + A[1]*d, z: headC.z + A[2]*d});
        const disc = (c, q) => Array.from({length: 16}, (_, i) => ({x: c.x + q*Math.cos(i*Math.PI/8), y: c.y + q*Math.sin(i*Math.PI/8)}));
        const nose = o => g.appendChild(el('path', {d: `M ${hullOf([...disc(at(8.5), r*0.3), ...disc(at(13.4), r*0.15)]).map(q => `${q.x.toFixed(2)} ${q.y.toFixed(2)}`).join(' L ')} Z`,
          fill:'var(--body)', stroke:LIMB, 'stroke-width':1.4, 'stroke-linejoin':'round', 'data-nose':'', ...(o < 1 ? {opacity: o.toFixed(2)} : {})}));
        nose(1);
        g.appendChild(el('circle', {cx:hc.x, cy:hc.y, r, fill:'var(--body-shade)', 'data-head':''}));
        const s = fx >= 0 ? 1 : -1, rx = Math.max(0.01, r * Math.abs(toward));
        const f = v => v.toFixed(2), top = `${f(hc.x)} ${f(hc.y - r)}`, bot = `${f(hc.x)} ${f(hc.y + r)}`;
        const sweepFace = s > 0 ? 1 : 0;
        const sweepBack = (toward >= 0) === (s > 0) ? 1 : 0;
        g.appendChild(el('path', {d:`M ${top} A ${f(r)} ${f(r)} 0 0 ${sweepFace} ${bot} ` +
          `A ${f(rx)} ${f(r)} 0 0 ${sweepBack} ${top} Z`, fill:'var(--body)', 'data-face':'',
          ...(lean ? { transform: `rotate(${f(lean)} ${f(hc.x)} ${f(hc.y)})` } : {})}));
        g.appendChild(el('circle', {cx:hc.x, cy:hc.y, r, fill:'none', stroke:LIMB, 'stroke-width':1.6}));
        const over = Math.min(1, Math.max(0, (toward - 0.2) / 0.4));
        if (over > 0) nose(over);
      }});
    } else {
      items.push({part:'torso', depth:(hipD + waistD)/2,
        paint: seg(hipPt, waistPt, 'var(--ink)', 5, {opacity:.85,'data-torso':'lower'}, [0, back(5)])});
      items.push({part:'torso', depth:(waistD + shD)/2,
        paint: seg(waistPt, shPt, 'var(--ink)', 5, {opacity:.85,'data-torso':'upper'}, [back(5), 0])});
    }

    /* ─── arms ──────────────────────────────────────────────── */
    /* Four segments, sorted individually. The elbow circle travels with whichever
       of its two segments is nearer, because it is a joint between them and cannot
       be behind one and in front of the other.

       data-arm-side is in the DOM and not in the ink: which arm this is remains
       something the drawing does not say, exactly as the brief requires, but it is
       a fact the renderer knows and the markup was throwing away. A checker cannot
       assert "both hands are accounted for" without it. */
    if(SHOW.arm){
      for(const [side, which] of [[-1,'L'],[1,'R']]){
        const j = shoulderJoint(pose, side), hand = pose[which+'H'];
        const eb = elbowAt(pose, side, which);
        const jp={x:ax(j),y:H(j.z)}, ep={x:ax(eb),y:H(eb.z)}, hp={x:ax(hand),y:H(hand.z)};
        /* A hand on the ice is a contact (rig-math.js, *a body on the ice*), ringed where it
           touches like a blade or a knee. */
        if (hand.ice) g.appendChild(el('circle',{cx:hp.x,cy:H(0),r:3.2,fill:'none',stroke:'var(--ink)',
          'stroke-width':1.3,opacity:.85,'data-contact':'hand'}));

        /* Projected bend: how far the elbow sits off the shoulder-to-hand line, in
           the panel's own units. This is the quantity model.md's rule is about —
           not the 3D bend, which can be large while the picture shows none, which
           is exactly how the zigzag got shipped. */
        const dx = hp.x - jp.x, dy = hp.y - jp.y;
        const len = Math.hypot(dx, dy) || 1e-6;
        const bendPx = Math.abs((ep.x - jp.x)*dy - (ep.y - jp.y)*dx) / len;
        const endOn = bendPx < ARM_END_ON;

        const jd = near(j), ed = near(eb), hd = near(hand);
        const dot = () => {
          /* Which hand is which, when the move's own data says there is a
             distinction to make. ASYM is a fact about the MOVE, read once at mount
             — a painter only ever sees one frame, and testing the interpolated
             pose here makes the letters appear mid-glide on any move reaching a
             check from a neutral carriage. */
          if(ASYM){
            g.appendChild(el('circle',{cx:hp.x,cy:hp.y,r:5.4,fill:LIMB}));
            const tx2 = el('text',{x:hp.x,y:hp.y,fill:'var(--ice)','font-size':7.2,
              'font-family':'ui-sans-serif, -apple-system, sans-serif','font-weight':600,
              'text-anchor':'middle','dominant-baseline':'central','data-hand':which});
            tx2.textContent = which;
            g.appendChild(tx2);
          } else {
            g.appendChild(el('circle',{cx:hp.x,cy:hp.y,r:3,fill:LIMB,'data-hand':which}));
          }
        };

        if (BODY) {
          /* The arm as two tapered capsules and a hand. Foreshortening needs no special
             case here: an arm pointing at the camera draws as the knuckle of its own two
             capsules, which is what it looks like. */
          const nearerArm = near(shoulderJoint(pose, side)) >= near(shoulderJoint(pose, -side));
          const js = P2(dropped(j)), round = capsuleRound(js, ep, rad(9), rad(7));
          const R = 9 * S * Math.min(1, Math.hypot(ep.x - js.x, ep.y - js.y) / (31 * S * 0.7));
          join.arms.push({P: round, at: js, R});
          const Re = 6.5 * S * Math.min(1, Math.hypot(ep.x - js.x, ep.y - js.y) / (31 * S * 0.6), Math.hypot(hp.x - ep.x, hp.y - ep.y) / (29 * S * 0.6));
          const foreRound = capsuleRound(ep, hp, rad(7), rad(5.5));
          const foreSlim = {P: capsuleRound(ep, hp, rad(6.6), rad(5)), at: ep, R: Re}, upperSlim = {P: capsuleRound(js, ep, rad(8.6), rad(6.6)), at: ep, R: Re};
          items.push({part:'arm'+which, depth:(jd + ed)/2, paint: () => {
            let fill = fillOf(nearerArm, top);
            if (!nearerArm) fill = fadeTo(`arm-${uid}-${off.who ?? 'one'}`, js, ep, top);
            capsule(js, ep, rad(9), rad(7), fill, 1.4, {'data-arm':'upper','data-arm-side':which, ...joined(round, [{P: join.chest, at: js, R}, foreSlim])});
          }});
          items.push({part:'arm'+which, depth:(ed + hd)/2, paint: () => {
            capsule(ep, hp, rad(7), rad(5.5), fillOf(nearerArm, top), 1.4, {'data-arm':'fore','data-arm-side':which, ...joined(foreRound, [upperSlim])});
            if (ASYM) dot();
            else g.appendChild(el('circle',{cx:hp.x,cy:hp.y,r:rad(8.5),fill:fillOf(nearerArm),stroke:LIMB,
              'stroke-width':1.4,'data-hand':which}));
          }});
        } else if(endOn){
          /* One segment, no joint, no joint circle. Past this threshold the arm
             points at or away from the camera and the bend is unrepresentable;
             drawing an elbow here draws a fact the panel cannot carry. */
          items.push({part:'arm'+which, depth:(jd + hd)/2, paint: cased => {
            seg(jp, hp, LIMB, ARM_W, {'data-arm':'straight','data-arm-side':which,'data-end-on':''})(cased);
            dot();
          }});
        } else {
          const nearerIsFore = (ed + hd)/2 > (jd + ed)/2;
          const elbow = () => g.appendChild(el('circle',{cx:ep.x,cy:ep.y,r:2.4,
            fill:'var(--ice)',stroke:LIMB,'stroke-width':1.6,'data-elbow':which}));
          items.push({part:'arm'+which, depth:(jd + ed)/2, paint: cased => {
            seg(jp, ep, LIMB, ARM_W, {'data-arm':'upper','data-arm-side':which}, [0, back(ARM_W)])(cased);
            if(!nearerIsFore) elbow();
          }});
          items.push({part:'arm'+which, depth:(ed + hd)/2, paint: cased => {
            seg(ep, hp, LIMB, ARM_W, {'data-arm':'fore','data-arm-side':which}, [back(ARM_W), 0])(cased);
            if(nearerIsFore) elbow();
            dot();
          }});
        }
      }
    }

    /* This skater's items and bars, moved to where the skater stands in the view. */
    const moved = paint => off.x ? (...a) => {
      const gg = el('g', {transform: `translate(${(off.x * S).toFixed(2)} 0)`, 'data-skater': off.who || ''});
      root.appendChild(gg); const keep = g; g = gg; paint(...a); g = keep; } : paint;
    for (let k = firstItem; k < items.length; k++) {
      items[k].depth += off.depth; items[k].paint = moved(items[k].paint); }
    bars.push(moved(() => {
      if(BODY ? SHOW.lines : SHOW.hip) bar(hipPt, inBody(pose).hipYaw, 17, 'var(--hip)', pose);
      if(BODY ? SHOW.lines : SHOW.sh)  bar(BODY ? P2(dropped(pose.sh)) : shPt,  inBody(pose).shYaw,  21, 'var(--shoulder)', pose);
    }));
    };
    if (frame.pair) for (const sk of frame.pair) drawSkater(sk.pose, sk.off);
    else drawSkater(pose0);

    /* Casing says "I am in front of this", so the furthest item gets none. That is
       the whole rule — the sibling exception is gone, because retraction removes
       the notch it was there to prevent. */
    items.sort((a,b) => a.depth - b.depth);
    items.forEach((it, i) => { curDepth = it.depth; it.paint(i > 0); });

    // hip and shoulder bars foreshorten as they rotate — that IS the rotation cue
    const barF = (yaw) => mode==='side' ? Math.sin(yaw*D2R) : Math.cos(yaw*D2R);
    const bar=(pt,yaw,halfCm,col,pose)=>{
      if (pose?.turn) { const R = alongOf(pose, lateral(yaw)), x = (mode==='side' ? R[0] : R[1])*halfCm*S, y = -R[2]*halfCm*S;
        g.appendChild(el('line',{x1:pt.x-x,y1:pt.y-y,x2:pt.x+x,y2:pt.y+y,stroke:col,'stroke-width':SHOW.body ? 3 : 4.5,'stroke-linecap':'round'}));
        g.appendChild(el('circle',{cx:pt.x,cy:pt.y,r:SHOW.body ? 2.4 : 3,fill:col})); return; }
      const half = Math.abs(barF(yaw))*halfCm*S;
      g.appendChild(el('line',{x1:pt.x-half,y1:pt.y,x2:pt.x+half,y2:pt.y,
        stroke:col,'stroke-width':SHOW.body ? 3 : 4.5,'stroke-linecap':'round'}));
      g.appendChild(el('circle',{cx:pt.x,cy:pt.y,r:SHOW.body ? 2.4 : 3,fill:col}));
    };
    for (const b of bars) b();
  };
}

/* ═══ mount ═══════════════════════════════════════════════════

   One rig, however many views the caller asks for. Returns a handle rather
   than wiring its own controls, so the same engine serves a single diagram on
   an element page and the full explorer. */

/* THE PLAYBACK RATES THE CONTROL CYCLES THROUGH. Here rather than in the
   component's script because BodyFrame.astro has to render the button's opening
   label on the server, from the move's own `speed`, and a second copy of this
   list in the markup would be a second answer to what "½×" means. Discrete
   steps, not a slider — it gets used one-handed in gloves. */
export const RATES = [[1, '1×', 'full speed'], [.5, '½×', 'half speed'],
                      [.25, '¼×', 'quarter speed'], [.125, '⅛×', 'an eighth of full speed']];

/* Which step a move opens on. An unlisted speed falls to full, rather than
   throwing or silently picking the nearest — a move asking for a rate the
   control cannot reach is a mistake worth seeing in the button. */
export const rateIndex = move => {
  const i = RATES.findIndex(r => r[0] === (move?.speed ?? 1));
  return i === -1 ? 0 : i;
};

export function mount(host, {
  move = 'waltz', views = ['top', 'side', 'rear'], show = {}, onFrame, autoplay = true, width,
} = {}) {
  const SHOWN = { hip: true, sh: true, free: true, arm: true, ...show };
  const m = MOVES[move];
  if (!m) throw new Error(`unknown move: ${move}`);
  /* A move that names its views is drawn in those only (moves.js, viewsOf). */
  if (m.views) views = views.filter(v => m.views.includes(v));

  const path = buildPath(m);
  /* `cam` is the pose as the side and rear views see it: the same pose, turned into a
     camera that comes round after a turning step rather than with it (rig-math.js,
     cameraLag, profilePoseAt). On every move without a step it is the pose itself. */
  const frames = path.map((p, i) => { const t = i / (path.length - 1);
    return { p, idx: i, dist: p.d, pose: poseAt(m, t), cam: profilePoseAt(m, t) }; });

  /* Tallest thing the renderer will draw, across the whole move. */
  /* THE HEAD COUNTS — 19/12/2026. The body draws a head whose crown is about 33 cm up the
     line of the back from the shoulders, and this measured the shoulders: so the crown went
     off the top of the rear card of a left forward inside three turn (Martyn), and of every
     other move whose shoulders came near the top. The crown is now measured as drawn. */
  const crown = p => { const w = p.spine ?? {t: p.sh.t/2, n: p.sh.n/2, z: (p.hipZ + p.sh.z)/2};
    const Q = {t: 2*w.t - p.sh.t/2, n: 2*w.n - p.sh.n/2, z: 2*w.z - (p.hipZ + p.sh.z)/2};
    const u = unit([p.sh.t - Q.t, p.sh.n - Q.n, p.sh.z - Q.z]);
    return p.sh.z + u[2] * 22 + 10.5; };
  const maxZ = frames.reduce((hi, f) => {
    const p = f.pose;
    return Math.max(hi, p.sh.z + 12, p.hipZ + 12, p.L.z + 12, p.R.z + 12, p.LH.z + 12, p.RH.z + 12, crown(p) + 4);
  }, 0);

  /* `width` lets two skaters set side by side share one scale (ErrorFrame). */
  const vw = Math.max(width ?? 0, reachWidth(frames, maxZ));

  /* A fact about the MOVE's data, read once. Testing the interpolated pose inside
     a painter instead makes the letters appear mid-glide on any move that reaches
     a check from a neutral carriage — a painter only ever sees one frame. */
  const asym = armsAuthored(m);

  const painters = [];
  host.textContent = '';
  const card = (title, sub) => {
    const c = document.createElement('div');
    c.className = 'bf-card';
    /* A label, not a heading: as an h3 it sat under the page's h1 with no h2
       between, which a screen reader announces as a skipped level. */
    const h = document.createElement('p');
    h.className = 'bf-h';
    h.innerHTML = `${title} <span>· ${sub}</span>`;
    const s = document.createElementNS(NS, 'svg');
    c.append(h, s);
    return { c, s };
  };
  if (views.includes('top')) {
    const { c, s } = card('Top-down', 'tracing and rotation');
    host.appendChild(c);
    painters.push(viewTop(s, m, path, frames, SHOWN));
  }
  if (views.includes('side') || views.includes('rear')) {
    const row = document.createElement('div');
    row.className = 'bf-pair';
    host.appendChild(row);
    for (const [mode, title, sub] of [['side', 'Side', 'height, knee and swing'],
                                      ['rear', 'From behind', 'lean and alignment']]) {
      if (!views.includes(mode)) continue;
      const { c, s } = card(title, sub);
      row.appendChild(c);
      painters.push(viewProfile(s, mode, SHOWN, maxZ, asym, { vw }));
    }
  }

  /* Real time is the wrong speed for learning a jump. A skater watching this
     wants it slowed down, not scrubbed — scrubbing gives you frames, slowing
     gives you the movement.

     WHICH IS WHY A MOVE MAY OPEN SLOWER — 19/09/2026, Martyn: a spin is worth
     running slower so a skater sees the movements rather than the results; they
     can take it to full speed if they want, but that is not where it should
     start. The control has said this in its own comment since it was written and
     still opened every move at 1×. `speed` on the move is the rate it opens at
     and nothing else — the button cycles from there exactly as before. */
  let i = 0, playing = autoplay, last = 0, raf = 0, speed = m.speed ?? 1;
  const seek = n => {
    i = Math.min(frames.length - 1, Math.max(0, n));
    const f = frames[Math.round(i)];
    for (const paint of painters) paint(f);
    const sk = f.pose.skate;
    /* A body on the ice is not in the air (rig-math.js, *a body on the ice*): the readout
       says what it is on, as "on the ice, sitting", "on the knees", "on the hands". */
    const down = sk ? [] : groundedBy(f.pose);
    const knees = down.filter(d => d.endsWith('knee')).length;
    /* The whole phrase, because the pages used to put "on the" in front of it and a jump
       read "on the in the air" (23/12/2026). */
    const z = sk && bladeZone(f.pose[sk].pitch || 0);
    const zone = sk ? (/^(forward of|behind|off) /.test(z) ? z : `on the ${z}`)
      : f.pose.seat ? 'on the ice, sitting'
      : knees ? (knees === 2 ? 'on the knees' : down.some(d => d.endsWith('hand')) ? 'on the knee and hand' : 'on the knee')
      : down.length ? 'on the hands' : 'in the air';
    onFrame?.(i, f.pose, Math.round(f.pose.shYaw - f.pose.hipYaw), zone);
  };
  const tick = now => {
    const dt = Math.min(64, now - (last || now));
    last = now;
    if (playing) {
      i += (dt / 1000) * (frames.length - 1) / m.duration * speed;
      if (i >= frames.length - 1) i = 0;
      seek(i);
    }
    raf = requestAnimationFrame(tick);
  };
  seek(0);
  raf = requestAnimationFrame(tick);

  /* THE KEY POSITIONS — 23/12/2026: the frame where each caption begins, and the last one, for
     the buttons that step between them. Rounded up, so the frame is past its key and wears
     that key's caption. */
  const N = frames.length - 1;
  const steps = [...new Set([...m.keys.filter((k, j, K) => !j || k.ph !== K[j - 1].ph).map(k => Math.min(N, Math.ceil(k.t * N - 1e-6))), N])].sort((a, b) => a - b);

  return {
    frames: frames.length,
    width: vw,
    steps,
    get at() { return i; },
    /* The next or previous key position from here, stopped on it; past the end it comes round. */
    step(d) {
      const here = Math.round(i);
      const to = d > 0 ? steps.find(s => s > here) ?? steps[0] : steps.findLast(s => s < here) ?? steps.at(-1);
      playing = false; seek(to);
    },
    seek,
    set playing(v) { playing = v; },
    get playing() { return playing; },
    set speed(v) { speed = v; },
    get speed() { return speed; },
    setShow(k, v) { SHOWN[k] = v; seek(i); },
    destroy() { cancelAnimationFrame(raf); },
    note: m.note,
  };
}

/* ═══ mountPair — TWO SKATERS IN ONE SCENE ═══════════════════
   17/12/2026, docs/spec-pairs.md. Each partner is drawn by the renderers above,
   unchanged: the top view twice into one svg, sharing one box and placed in the ice
   frame; the side and rear views once, with both bodies in one sorted list. The side
   and rear cameras stand still, beside and at the end of the pair's ground, looking at
   the centre, because a camera riding on either partner would hide the orbit. */
export function mountPair(host, {
  pair = 'pivotFigure', views = ['top', 'side', 'rear'], show = {}, onFrame, autoplay = true, scale = 0.8,
} = {}) {
  const SHOWN = { hip: true, sh: true, free: true, arm: true, ...show };
  const P = PAIRS[pair];
  if (!P) throw new Error(`unknown pair: ${pair}`);
  const who = { lead: MOVES[P.lead], follow: P.rides ? CARRIED[P.follow] : MOVES[P.follow] };
  const N = 320;
  /* A HELD OR THROWN FOLLOW HAS NO PATH OF ITS OWN (moves.js, *one partner held or thrown*),
     so one is made from where the lead puts it: the skating blade's contact while there is
     one, easing onto the hip over eight frames once there is not. */
  const place = P.place ?? {};
  for (const r of ['lead', 'follow']) place[r] ??= { x: 0, y: 0, deg: 0 };
  const both = P.rides ? Array.from({ length: buildPath(who.lead).length }, (_, i, a = buildPath(who.lead)) => pairAt(P, i / (a.length - 1))) : null;
  const rode = both && (() => {
    const on = both.map(b => onIceOf(b.follow.pose, b.follow.pose.skate) ? b.follow.pose[b.follow.pose.skate] : null);
    return both.map((b, i) => { let k = 0; while (k < 8 && !on[i - k] && !on[i + k]) k++;
      const q = on[i - k] ?? on[i + k], g = q ? 1 - k / 8 : 0, w = b.follow.w, ot = q ? q.t * g : 0, n = q ? q.n * g : 0;
      return { x: w.hip.x + w.T.x * ot + w.N.x * n, y: w.hip.y + w.T.y * ot + w.N.y * n, th: w.th, ot, on: n, d: 0 }; });
  })();
  const sample = (role, t) => {
    if (both) return both[Math.round(t * (both.length - 1))][role];
    return { pose: poseAt(who[role], t), w: placedAt(who[role], place[role], t) };
  };
  const paths = { lead: buildPath(who.lead), follow: rode ?? buildPath(who.follow) };
  const framesOf = role => paths[role].map((p, i) => { const t = i / (paths[role].length - 1);
    const pose = both ? both[i][role].pose : poseAt(who[role], t);
    return { p, idx: i, dist: 0, pose, cam: pose }; });
  const own = { lead: framesOf('lead'), follow: framesOf('follow') };
  /* A pair about a fixed centre is seen by cameras that stand still. Any other pair
     travels, and the cameras go with it, midway between the two. */
  const mid = t => { const a = sample('lead', t).w.hip, b = sample('follow', t).w.hip; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const camFor = (role, t) => {
    const s = sample(role, t), D = -s.w.th * 180 / Math.PI, C = P.centre ?? mid(t);
    const pose = reframe(s.pose, D), dx = s.w.hip.x - C.x, dy = s.w.hip.y - C.y;
    return { side: { pose, off: { x: dx, depth: dy, who: role } },
             rear: { pose, off: { x: dy, depth: -dx, who: role } } };
  };

  /* One box for both, in the world. */
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const role of ['lead', 'follow']) for (const p of paths[role]) {
    const pl = place[role], a = pl.deg * Math.PI / 180;
    const x = p.x * Math.cos(a) - p.y * Math.sin(a) + pl.x, y = p.x * Math.sin(a) + p.y * Math.cos(a) + pl.y;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const box = { x0, y0, x1, y1 }, pad = P.rides ? 118 : 90;

  const painters = [];
  host.textContent = '';
  const card = (title, sub) => {
    const c = document.createElement('div');
    c.className = 'bf-card';
    const h = document.createElement('p');
    h.className = 'bf-h';
    h.innerHTML = `${title} <span>· ${sub}</span>`;
    const s = document.createElementNS(NS, 'svg');
    c.append(h, s);
    return { c, s };
  };
  if (views.includes('top')) {
    const { c, s } = card('Top-down', P.apart ? 'both tracings' : 'both tracings, and the hold');
    host.appendChild(c);
    const gs = [];
    const tops = ['lead', 'follow'].map(role => {
      const g = el('g', { 'data-skater': role }); s.appendChild(g); gs.push(g);
      return viewTop(g, who[role], paths[role], own[role], SHOWN,
        { box, pad, place: place[role], bs: 1, who: role });
    });
    /* Each half set its own viewBox on its group, the same one, since the box is shared. */
    s.setAttribute('viewBox', gs[0].getAttribute('viewBox'));
    painters.push(f => { tops[0](f.lead); tops[1](f.follow); });
  }
  /* As wide as the two of them reach, like one skater's views (reachWidth). */
  const S0 = P.tall ? 1 : P.wide ? 0.76 : P.rides ? 1.2 : scale;
  let ext = 0;
  for (let j = 0; j <= 60; j++) for (const role of ['lead', 'follow']) { const c = camFor(role, j / 60);
    for (const [mode, k] of [['side', 't'], ['rear', 'n']]) { const { pose: q, off } = c[mode];
      ext = Math.max(ext, Math.abs(off.x) + 38, Math.abs(off.x + q.sh[k]) + 38, ...['L', 'R'].map(w => Math.abs(off.x + q[w][k]) + 20), ...['LH', 'RH'].map(w => Math.abs(off.x + q[w][k]) + 8)); } }
  const vw = Math.min(VW_MAX, Math.max(VW_MIN, Math.ceil(2 * (ext * S0 + 10))));
  if (views.includes('side') || views.includes('rear')) {
    const row = document.createElement('div');
    row.className = 'bf-pair';
    host.appendChild(row);
    for (const [mode, title, sub] of [['side', 'Beside the rink', P.apart ? 'height and knees' : 'height, knees and the hold'],
                                      ['rear', 'From the end', 'lean and alignment']]) {
      if (!views.includes(mode)) continue;
      const { c, s } = card(title, sub);
      row.appendChild(c);
      const paint = viewProfile(s, mode, SHOWN, 190, true,
        { vw, scale: S0, vh: P.tall ? 360 : P.wide ? 250 : P.rides ? 270 : 230 });
      painters.push(f => paint({ p: f.lead.p, dist: P.centre ? 0 : mid(f.t).x, pose: f.lead.pose, pair: f.pairs[mode] }));
    }
  }

  const frames = N;
  const frameAt = i => {
    const t = i / (frames - 1);
    const at = role => own[role][Math.round(t * (own[role].length - 1))];
    const L = camFor('lead', t), F = camFor('follow', t);
    return { t, lead: at('lead'), follow: at('follow'),
             pairs: { side: [L.side, F.side], rear: [L.rear, F.rear] } };
  };
  let i = 0, playing = autoplay, last = 0, raf = 0, speed = 1;
  const seek = n => {
    i = Math.min(frames - 1, Math.max(0, n));
    const f = frameAt(Math.round(i));
    for (const paint of painters) paint(f);
    onFrame?.(i, f.lead.pose, Math.round(f.lead.pose.shYaw - f.lead.pose.hipYaw), '');
  };
  const tick = now => {
    const dt = Math.min(64, now - (last || now));
    last = now;
    if (playing) {
      i += (dt / 1000) * (frames - 1) / P.duration * speed;
      if (i >= frames - 1) i = 0;
      seek(i);
    }
    raf = requestAnimationFrame(tick);
  };
  seek(0);
  raf = requestAnimationFrame(tick);
  return {
    frames, seek,
    set playing(v) { playing = v; }, get playing() { return playing; },
    set speed(v) { speed = v; }, get speed() { return speed; },
    setShow(k, v) { SHOWN[k] = v; seek(i); },
    destroy() { cancelAnimationFrame(raf); },
    note: P.note,
  };
}
