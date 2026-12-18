// The picture of the home on Tělo (MRD 4.6f): the painted room with the objects of the day, the keeper and
// the existing animated flame standing on the hearth. One SVG; what it draws comes from domain/scene-art.js.
// It stores nothing and asks for nothing: the view hands in the day, the newest done need and the flame.

import { el, svg } from './dom.js';
import { FLOOR, SCENE_CANVAS, SCENE_ROOM, SHADOW_Z, keeperLayer, objectLayers, fireSpot, sceneView, shadowLayers, viewBoxOf } from '../domain/scene-art.js';

const FIRE_Z = fireSpot('spark').z;

function imageNode({ href, x, y, width, height, z, id, transform = null }) {
  return svg('image', { href, x: x.toFixed(1), y: y.toFixed(1), width: width.toFixed(1), height: height.toFixed(1), transform, 'data-z': z, 'data-layer': id, 'aria-hidden': 'true' });
}

/** The soft gradient of a contact shadow (dark in the middle, clear at the edge); referenced by the shadow ellipses. */
function shadowDefs() {
  return svg(
    'defs',
    {},
    svg(
      'radialGradient',
      { id: 'scene-shadow' },
      svg('stop', { offset: '0', 'stop-color': '#120a05', 'stop-opacity': '0.62' }),
      svg('stop', { offset: '0.6', 'stop-color': '#120a05', 'stop-opacity': '0.46' }),
      svg('stop', { offset: '1', 'stop-color': '#120a05', 'stop-opacity': '0' })
    )
  );
}

/**
 * The contact shadows: ellipses drawn in floor coordinates and laid on the floor by the floor's own projection,
 * so each is as flat as the floor under the piece it belongs to. One group, below every piece that stands.
 */
function shadowGroup({ visualDay, lastNeed }) {
  const group = svg('g', {
    class: 'scene-shadows',
    'data-z': SHADOW_Z,
    'aria-hidden': 'true',
    transform: `matrix(1 ${FLOOR.ku} -1 ${FLOOR.kv} ${FLOOR.origin[0]} ${FLOOR.origin[1]})`,
  });
  for (const shadow of shadowLayers({ visualDay, lastNeed })) {
    group.append(svg('ellipse', { cx: shadow.s.toFixed(1), cy: shadow.t.toFixed(1), rx: shadow.rs.toFixed(1), ry: shadow.rt.toFixed(1), fill: 'url(#scene-shadow)', 'data-shadow': shadow.id }));
  }
  return group;
}

/**
 * Puts the flame (an `svg.avatar` made by avatarSvg without keeper and caption) on the hearth: the nested
 * <svg> is scaled so its brazier is as wide as the owner's fire for this tier, and its foot stands on the spot.
 */
function placeFlame(avatar, tierId) {
  const { at, width } = fireSpot(tierId);
  const [, top, viewWidth, viewHeight] = avatar.getAttribute('viewBox').split(/\s+/).map(Number);
  const footX = Number(avatar.getAttribute('data-foot-x'));
  const footY = Number(avatar.getAttribute('data-foot-y'));
  const scale = width / Number(avatar.getAttribute('data-brazier-w'));
  avatar.setAttribute('x', (at[0] - footX * scale).toFixed(1));
  avatar.setAttribute('y', (at[1] - (footY - top) * scale).toFixed(1));
  avatar.setAttribute('width', (viewWidth * scale).toFixed(1));
  avatar.setAttribute('height', (viewHeight * scale).toFixed(1));
  avatar.classList.add('avatar-in-scene');
  avatar.setAttribute('aria-hidden', 'true');
  avatar.setAttribute('data-z', FIRE_Z);
  return avatar;
}

/** Inserts `node` before the first layer that lies in front of it (higher `data-z`), keeping the back-to-front order. */
function insertByZ(root, node) {
  const z = Number(node.getAttribute('data-z'));
  const front = [...root.querySelectorAll(':scope > [data-z]')].find((other) => other !== node && Number(other.getAttribute('data-z')) > z);
  if (front) root.insertBefore(node, front);
  else root.append(node);
}

/**
 * The whole picture for `visualDay` (the pack's day: scene days + 1). `avatar` is the flame of `tierId`;
 * `lastNeed` is the newest done need (or null), which decides where the keeper stands; `label` is the one
 * accessible description of the picture.
 */
export function sceneStage({ visualDay, tierId, avatar, lastNeed = null, label, days = null }) {
  const view = sceneView({ visualDay });
  const root = svg(
    'svg',
    {
      class: 'scene-stage',
      viewBox: viewBoxOf(view),
      role: 'img',
      'aria-label': label,
      'data-visual-day': visualDay,
      'data-days': days,
      'data-need': lastNeed,
      'data-keeper': keeperLayer({ visualDay, lastNeed }).pose,
      'data-view': `${view.width}x${view.height}`,
    },
    svg('image', { class: 'scene-room', href: SCENE_ROOM, x: 0, y: 0, width: SCENE_CANVAS.width, height: SCENE_CANVAS.height, 'aria-hidden': 'true', 'data-z': 0, 'data-layer': 'room' })
  );
  root.append(shadowDefs());
  for (const layer of objectLayers({ visualDay })) root.append(imageNode(layer));
  insertByZ(root, shadowGroup({ visualDay, lastNeed }));
  const keeper = imageNode({ ...keeperLayer({ visualDay, lastNeed }), id: 'keeper' });
  keeper.setAttribute('class', 'scene-keeper');
  insertByZ(root, keeper);
  insertByZ(root, placeFlame(avatar, tierId));
  return root;
}

/**
 * Replaces the flame and the keeper of an existing picture (a need was ticked, the hours moved on) without
 * redrawing the room, so nothing blinks. The new keeper image is shown when it has loaded.
 */
export function updateStage(root, { visualDay, tierId, avatar, lastNeed = null, label }) {
  root.setAttribute('aria-label', label);
  const oldFlame = root.querySelector(':scope > svg.avatar');
  const flame = placeFlame(avatar, tierId);
  if (oldFlame) oldFlame.replaceWith(flame);
  else insertByZ(root, flame);

  const layer = keeperLayer({ visualDay, lastNeed });
  root.setAttribute('data-need', lastNeed ?? '');
  root.querySelector(':scope > g.scene-shadows')?.replaceWith(shadowGroup({ visualDay, lastNeed }));
  for (const pending of root.querySelectorAll(':scope > .scene-keeper[visibility="hidden"]')) pending.remove();
  const current = root.querySelector(':scope > .scene-keeper');
  if (current && current.getAttribute('href') === layer.href) return;
  root.setAttribute('data-keeper', layer.pose);
  const next = imageNode({ ...layer, id: 'keeper' });
  next.setAttribute('class', 'scene-keeper');
  const swap = () => {
    if (current?.isConnected) current.remove();
    next.removeAttribute('visibility');
  };
  next.setAttribute('visibility', 'hidden');
  next.addEventListener('load', swap, { once: true });
  next.addEventListener('error', swap, { once: true });
  insertByZ(root, next);
  setTimeout(swap, 600);
}

/** The line under the picture: the days that have passed (the part the flame caption used to carry). */
export function daysLine(text) {
  return el('p', { class: 'scene-days', id: 'scene-days' }, text);
}
