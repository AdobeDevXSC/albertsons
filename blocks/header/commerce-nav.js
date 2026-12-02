/*
 * Commerce header tools: mini-cart and customer account (sign-in) panels.
 * Added to the existing header tools row; independent of the demo "Login" link
 * (Cloudflare Access) that header.js manages.
 */
import { getMetadata, buildBlock, decorateBlock, loadBlock } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';

const SHOW = 'is-open';
const EXCLUDE_MINI_CART_PATHS = ['/checkout'];

const label = (labels, key, fallback) => labels?.Global?.[key] ?? fallback;

/**
 * Lazy-loads a panel once, queueing a toggle that arrives while it loads.
 */
async function ensureLoaded(panel, button, loader) {
  if (panel.dataset.loaded === 'true') return;
  if (panel.dataset.loading === 'true') return;
  button.setAttribute('aria-busy', 'true');
  panel.dataset.loading = 'true';
  try {
    await loader();
    panel.dataset.loaded = 'true';
  } finally {
    panel.dataset.loading = 'false';
    button.removeAttribute('aria-busy');
  }
}

function createTool(className, markup) {
  const wrap = document.createElement('div');
  wrap.className = `nav-commerce-tool ${className}`;
  wrap.innerHTML = markup;
  return wrap;
}

/**
 * @param {Element} tools The header `.nav-tools` element
 * @param {Document|ShadowRoot} eventRoot Root that receives outside-click and key events
 */
export default async function initCommerceNav(tools, eventRoot) {
  const [
    { events },
    { getCookie },
    commerce,
  ] = await Promise.all([
    import('@dropins/tools/event-bus.js'),
    import('@dropins/tools/lib.js'),
    import('../../scripts/commerce.js'),
  ]);
  const {
    fetchPlaceholders, rootLink, CUSTOMER_ACCOUNT_PATH, CUSTOMER_LOGIN_PATH,
  } = commerce;
  const labels = await fetchPlaceholders().catch(() => ({}));

  /* ---------- mini cart ---------- */
  const cartTool = createTool('nav-minicart', `
    <button type="button" class="nav-tool nav-cart-button" aria-label="${label(labels, 'Cart', 'Cart')}"
      aria-haspopup="dialog" aria-expanded="false" aria-controls="minicart-panel"></button>
    <div class="nav-tools-panel minicart-panel" id="minicart-panel"></div>
    <div class="nav-cart-status" role="status" aria-live="polite"></div>`);
  const cartButton = cartTool.querySelector('.nav-cart-button');
  const cartPanel = cartTool.querySelector('.minicart-panel');
  const cartStatus = cartTool.querySelector('.nav-cart-status');
  if (EXCLUDE_MINI_CART_PATHS.includes(window.location.pathname)) cartTool.hidden = true;

  const loadMiniCart = () => ensureLoaded(cartPanel, cartButton, async () => {
    const meta = getMetadata('mini-cart');
    const path = meta ? new URL(meta, window.location).pathname : '/mini-cart';
    // Prefer the authored /mini-cart fragment so authors can configure the block;
    // fall back to a default block when the fragment does not exist.
    const fragment = await loadFragment(path).catch(() => null);
    if (fragment?.firstElementChild) {
      cartPanel.append(fragment.firstElementChild);
    } else {
      const block = buildBlock('commerce-mini-cart', '');
      cartPanel.append(block);
      decorateBlock(block);
      await loadBlock(block);
    }
  });

  const setPanel = (panel, button, show) => {
    panel.classList.toggle(SHOW, show);
    button.setAttribute('aria-expanded', String(show));
  };

  const toggleMiniCart = async (show) => {
    if (show) {
      await loadMiniCart();
      const { publishShoppingCartViewEvent } = await import('@dropins/storefront-cart/api.js');
      publishShoppingCartViewEvent();
    }
    setPanel(cartPanel, cartButton, show);
  };
  cartButton.addEventListener('click', () => toggleMiniCart(!cartPanel.classList.contains(SHOW)));

  let previousQuantity;
  events.on('cart/data', (data) => {
    const count = data?.totalQuantity ?? 0;
    if (count) cartButton.setAttribute('data-count', count);
    else cartButton.removeAttribute('data-count');

    const text = count === 1
      ? label(labels, 'CartWithItem', 'Cart with {count} item')
      : label(labels, 'CartWithItems', 'Cart with {count} items');
    cartButton.setAttribute('aria-label', count ? text.replace('{count}', count) : label(labels, 'Cart', 'Cart'));

    // announce changes only, not the initial value on page load
    if (previousQuantity !== undefined && previousQuantity !== count) {
      if (count) {
        const updated = count === 1
          ? label(labels, 'CartUpdatedWithItem', 'Cart updated, {count} item in cart')
          : label(labels, 'CartUpdatedWithItems', 'Cart updated, {count} items in cart');
        cartStatus.textContent = updated.replace('{count}', count);
      } else {
        cartStatus.textContent = label(labels, 'CartUpdatedEmpty', 'Cart updated, cart is empty');
      }
    }
    previousQuantity = count;
  }, { eager: true });

  /* ---------- account ---------- */
  const accountTool = createTool('nav-account', `
    <button type="button" class="nav-tool nav-account-button" aria-label="${label(labels, 'Account', 'My Account')}"
      aria-haspopup="dialog" aria-expanded="false" aria-controls="account-panel"></button>
    <div class="nav-tools-panel nav-account-panel" id="account-panel">
      <div class="nav-account-signin"></div>
      <ul class="nav-account-menu" hidden>
        <li><a href="${rootLink(CUSTOMER_ACCOUNT_PATH)}">${label(labels, 'MyAccount', 'My Account')}</a></li>
        <li><button type="button">${label(labels, 'Logout', 'Logout')}</button></li>
      </ul>
    </div>`);
  const accountButton = accountTool.querySelector('.nav-account-button');
  const accountPanel = accountTool.querySelector('.nav-account-panel');
  const signIn = accountTool.querySelector('.nav-account-signin');
  const menu = accountTool.querySelector('.nav-account-menu');
  const logout = menu.querySelector('button');

  events.on('authenticated', (isAuthenticated) => {
    menu.hidden = !isAuthenticated;
    signIn.hidden = !!isAuthenticated;
    const first = getCookie('auth_dropin_firstname');
    accountButton.setAttribute('aria-label', isAuthenticated && first
      ? `${label(labels, 'Account', 'My Account')}: ${first}`
      : label(labels, 'Account', 'My Account'));
    accountButton.classList.toggle('is-authenticated', !!isAuthenticated);
  }, { eager: true });

  const toggleAccount = async (show) => {
    if (show && !events.lastPayload('authenticated')) {
      await ensureLoaded(accountPanel, accountButton, async () => {
        const { default: initSignIn } = await import('./render-auth.js');
        await initSignIn(signIn);
      });
    }
    setPanel(accountPanel, accountButton, show);
    if (show) accountPanel.focus();
  };
  accountButton.addEventListener('click', () => toggleAccount(!accountPanel.classList.contains(SHOW)));

  logout.addEventListener('click', async () => {
    const { revokeCustomerToken } = await import('@dropins/storefront-auth/api.js');
    await revokeCustomerToken();
    const redirects = {
      '/checkout': rootLink('/cart'),
      '/customer': rootLink(CUSTOMER_LOGIN_PATH),
      '/order-details': rootLink('/'),
    };
    const match = Object.entries(redirects).find(([path]) => window.location.pathname.includes(path));
    if (match) window.location.href = match[1];
    else window.location.reload();
  });

  /* ---------- shared behavior ---------- */
  tools.append(accountTool, cartTool);

  const closeAll = () => {
    setPanel(cartPanel, cartButton, false);
    setPanel(accountPanel, accountButton, false);
  };
  eventRoot.addEventListener('click', (e) => {
    if (!cartTool.contains(e.target)) setPanel(cartPanel, cartButton, false);
    if (!accountTool.contains(e.target)) setPanel(accountPanel, accountButton, false);
  });
  eventRoot.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape') return;
    const open = cartPanel.classList.contains(SHOW) ? cartButton : accountButton;
    const wasOpen = cartPanel.classList.contains(SHOW) || accountPanel.classList.contains(SHOW);
    closeAll();
    if (wasOpen) open.focus();
  });
}
