// Draws the keeper of the fire (src/domain/keeper-art.js) as SVG. Classes only, no inline style.

import { KEEPER_BOX, KEEPER_POSES, keeperPlacement } from '../domain/keeper-art.js';
import { svg } from './dom.js';

/** `<g class="keeper">` for `pose` inside an avatar whose geometry is `view` ({k, ground, width}). */
export function keeperGroup(pose, view) {
  const art = KEEPER_POSES[pose] ?? KEEPER_POSES.sit;
  const { x, y, s } = keeperPlacement(view);
  const figure = svg('g', { class: `keeper-figure keeper-${pose}` });
  const lean = art.lean === 0 ? {} : { transform: `rotate(${art.lean} ${KEEPER_BOX.w / 2} ${KEEPER_BOX.h})` };
  const body = svg('g', lean, svg('path', { class: 'keeper-body', d: art.body }), svg('circle', { class: 'keeper-body', cx: art.head.cx, cy: art.head.cy, r: art.head.r }));
  figure.append(body);
  if (art.arm) figure.append(svg('path', { class: 'keeper-arm', d: art.arm }));
  if (art.cup) figure.append(svg('rect', { class: 'keeper-cup', x: art.cup.x, y: art.cup.y, width: art.cup.w, height: art.cup.h, rx: art.cup.r }));
  if (art.blanket) figure.append(svg('path', { class: 'keeper-blanket', d: art.blanket }));
  // Rim light on the side that faces the fire.
  figure.append(svg('path', { class: 'keeper-rim', d: art.body, transform: 'translate(1.2 0)' }));
  return svg('g', { class: 'keeper', 'data-pose': pose, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})` }, figure);
}
