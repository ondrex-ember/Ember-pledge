// "Můj svět" as a small tile on Dnes (build 29): the painted home as a static miniature that leads to Svět. The picture is
// decoration (the tile's text says what it is), and its flame is drawn without a frame loop, so Dnes still has exactly one
// running flame: the one of the hero. Presentation only; it stores nothing and asks for nothing.

import { msg } from '../i18n/index.js';
import { worldState } from '../domain/world.js';
import { el } from './dom.js';
import { sceneStage } from './scene-stage.js';

const p = msg.today.portal;

/**
 * @param {{ homeDays: number, tierId: string, avatar: SVGSVGElement }} options `avatar` must be drawn with `animate: false`.
 */
export function worldPortal({ homeDays, tierId, avatar }) {
  const world = worldState({ days: homeDays });
  const stage = sceneStage({ visualDay: homeDays + 1, tierId, avatar, lastNeed: null, label: '' });
  // The tile's text is the name of the link; the picture only decorates it.
  stage.removeAttribute('role');
  stage.removeAttribute('aria-label');
  stage.setAttribute('aria-hidden', 'true');
  stage.setAttribute('focusable', 'false');
  return el(
    'a',
    { class: 'world-portal', id: 'world-portal', href: '#/svet', 'data-days': String(homeDays) },
    stage,
    el('span', { class: 'world-portal-text' }, el('strong', { class: 'world-portal-title' }, p.title), el('span', { class: 'muted', id: 'world-portal-count' }, p.count(world.count, world.total)))
  );
}
