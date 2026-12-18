// App shell: header, five-tab bottom navigation (+ sub-navigation where a tab has two or more contents), hash router,
// update banner, footer disclaimer. The route table is src/ui/routes.js (MRD 12.34).

import { msg } from '../i18n/index.js';
import { mountDisclaimer } from './disclaimer.js';
import { el } from './dom.js';
import { icon } from './icons.js';
import { ROUTES, TABS, resolve, subRoutes } from './routes.js';
import { VIEWS } from './views.js';
import { APP_VERSION, BUILD } from '../version.js';

export { ROUTES, TABS };

/**
 * @param {HTMLElement} root
 * @param {{db: IDBDatabase | null, core: object}} ctx
 */
export function mountShell(root, ctx) {
  const banner = el('div', { class: 'banner', role: 'status', hidden: true });
  const header = el('header', { class: 'shell-header' }, el('h1', {}, msg.appName), el('span', { class: 'badge', id: 'test-badge' }, msg.testBadge), el('a', { class: 'version-link', id: 'version-link', href: '#/o-aplikaci', 'aria-label': msg.about.headerLinkLabel(APP_VERSION, BUILD) }, msg.about.headerLink(APP_VERSION, BUILD)));

  const navList = el('ul');
  const links = new Map();
  for (const tab of TABS) {
    const link = el('a', { href: tab.hash, 'data-tab': tab.id }, icon(tab.icon), el('span', { class: 'nav-label' }, msg.nav[tab.id]));
    links.set(tab.id, link);
    navList.append(el('li', {}, link));
  }
  const nav = el('nav', { class: 'shell-nav', 'aria-label': msg.nav.label }, navList);

  const notice = el('div', { id: 'disclaimer-slot' });
  const subnavSlot = el('div', { id: 'subnav-slot' });
  const main = el('main', { id: 'view', class: 'shell-main', tabindex: '-1' });
  const footer = el('footer', { class: 'shell-footer' }, msg.footer);

  root.replaceChildren(el('div', { class: 'shell' }, banner, header, notice, subnavSlot, main, footer, nav));
  const skipLink = document.querySelector('.skip-link');
  if (skipLink) skipLink.textContent = msg.skipLink;
  mountDisclaimer(notice, ctx);

  /** The sub-navigation of the current tab; nothing where the tab has fewer than two real contents. */
  function renderSubnav(route) {
    const siblings = subRoutes(route);
    if (siblings.length === 0) {
      subnavSlot.replaceChildren();
      return;
    }
    const list = el('ul');
    for (const sibling of siblings) {
      const link = el('a', { href: sibling.hash, 'data-sub': sibling.sub }, msg.nav[sibling.sub]);
      if (sibling.id === route.id) link.setAttribute('aria-current', 'page');
      list.append(el('li', {}, link));
    }
    subnavSlot.replaceChildren(el('nav', { class: 'shell-subnav', 'aria-label': msg.nav.subLabel(msg.nav[route.tab]) }, list));
  }

  let firstRender = true;
  let leaveView = null; // stops the timers of the view on screen (a view that starts any returns the function)
  function render() {
    const { route } = resolve(location.hash);
    for (const [id, link] of links) {
      if (id === route.tab) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    renderSubnav(route);
    if (leaveView) leaveView();
    leaveView = null;
    main.replaceChildren();
    const left = VIEWS[route.id](main, ctx);
    leaveView = typeof left === 'function' ? left : null;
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
