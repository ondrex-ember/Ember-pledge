// App shell: header, navigation, hash router, update banner, footer disclaimer.

import { msg } from '../i18n/index.js';
import { mountDisclaimer } from './disclaimer.js';
import { el } from './dom.js';
import { VIEWS } from './views.js';
import { APP_VERSION, BUILD } from '../version.js';

export const ROUTES = Object.freeze([
  { id: 'today', hash: '#/dnes' },
  { id: 'history', hash: '#/historie' },
  { id: 'bar', hash: '#/bar' },
  { id: 'achievements', hash: '#/uspechy' },
  { id: 'body', hash: '#/telo' },
  { id: 'settings', hash: '#/nastaveni' },
  { id: 'risk', hash: '#/dotaznik', nav: false }, // reachable from Dnes and Nastavení, not a tab
  { id: 'craving', hash: '#/chut', nav: false }, // reached from the "Mám chuť" button on Tělo and Dnes
  { id: 'about', hash: '#/o-aplikaci', nav: false }, // reached from the version link in the header and from Nastavení
]);

/**
 * @param {HTMLElement} root
 * @param {{db: IDBDatabase | null, core: object}} ctx
 */
export function mountShell(root, ctx) {
  const banner = el('div', { class: 'banner', role: 'status', hidden: true });
  const header = el('header', { class: 'shell-header' }, el('h1', {}, msg.appName), el('span', { class: 'badge', id: 'test-badge' }, msg.testBadge), el('a', { class: 'version-link', id: 'version-link', href: '#/o-aplikaci', 'aria-label': msg.about.headerLinkLabel(APP_VERSION, BUILD) }, msg.about.headerLink(APP_VERSION, BUILD)));

  const navList = el('ul');
  const links = new Map();
  for (const route of ROUTES.filter((r) => r.nav !== false)) {
    const link = el('a', { href: route.hash }, msg.nav[route.id]);
    links.set(route.id, link);
    navList.append(el('li', {}, link));
  }
  const nav = el('nav', { class: 'shell-nav', 'aria-label': msg.nav.label }, navList);

  const notice = el('div', { id: 'disclaimer-slot' });
  const main = el('main', { id: 'view', class: 'shell-main', tabindex: '-1' });
  const footer = el('footer', { class: 'shell-footer' }, msg.footer);

  root.replaceChildren(el('div', { class: 'shell' }, banner, header, nav, notice, main, footer));
  const skipLink = document.querySelector('.skip-link');
  if (skipLink) skipLink.textContent = msg.skipLink;
  mountDisclaimer(notice, ctx);

  function currentRoute() {
    return ROUTES.find((route) => route.hash === location.hash) ?? ROUTES[0];
  }

  let firstRender = true;
  function render() {
    const route = currentRoute();
    for (const [id, link] of links) {
      if (id === route.id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    main.replaceChildren();
    VIEWS[route.id](main, ctx);
    document.title = `${msg.views[route.id].title} – ${msg.appName}`;
    if (!firstRender) main.focus();
    firstRender = false;
  }

  window.addEventListener('hashchange', render);
  render();

  return {
    /** Show a non-dismissable error above the header (e.g. storage unavailable). */
    showFatal(message) {
      banner.replaceChildren(el('span', {}, message));
      banner.removeAttribute('hidden');
      banner.setAttribute('role', 'alert');
    },
    /** Offer a new app version; `accept` is called only when the user agrees. */
    showUpdateBanner(accept) {
      const button = el('button', { type: 'button' }, msg.update.action);
      button.addEventListener('click', accept, { once: true });
      banner.replaceChildren(el('span', {}, msg.update.message), button);
      banner.removeAttribute('hidden');
    },
  };
}
