import { fetchConfig } from '@theme/utilities';
import { CartLinesUpdateEvent, StandardEvents } from '@shopify/events';

/**
 * Keeps reward gift lines in sync with the cart total.
 *
 * A gift line carries the property `_regalo` and is excluded from the total that unlocks it.
 * When the total (without gifts) reaches a gift's threshold the gift is added once; below the
 * threshold it is removed. Making the gift free is done by an automatic discount in Shopify admin.
 *
 * Config comes from `#vl-cart-gifts-config` (snippets/cart-gifts-script.liquid):
 * `{ "gifts": [{ "variantId": number, "threshold": number (cents) }] }`
 */

const GIFT_PROPERTY = '_regalo';
const GIFT_VALUE = 'si';

/** @typedef {{ variantId: number, threshold: number }} Gift */
/** @typedef {{ key: string, variant_id: number, quantity: number, final_line_price: number, properties: Record<string, string> | null }} CartItem */

/** @type {Gift[]} */
const gifts = readConfig();

/** Events this module dispatched; ignored by its own listener. */
const ownEvents = new WeakSet();

/** Serializes reconciles so concurrent cart updates can't add a gift twice. */
let queue = Promise.resolve();

/** @returns {Gift[]} */
function readConfig() {
  const element = document.getElementById('vl-cart-gifts-config');
  if (!element?.textContent) return [];

  try {
    const config = JSON.parse(element.textContent);
    if (!Array.isArray(config?.gifts)) return [];
    return config.gifts.filter(
      /** @param {Gift} gift */ (gift) => Number.isFinite(gift?.variantId) && Number.isFinite(gift?.threshold)
    );
  } catch {
    return [];
  }
}

/** @param {CartItem} item */
function isGiftLine(item) {
  return Boolean(item.properties?.[GIFT_PROPERTY]);
}

/** @returns {string[]} Section IDs of the cart-items components on the page. */
function cartSectionIds() {
  const ids = new Set();
  for (const element of document.querySelectorAll('cart-items-component')) {
    if (element instanceof HTMLElement && element.dataset.sectionId) ids.add(element.dataset.sectionId);
  }
  return Array.from(ids);
}

async function fetchCart() {
  const response = await fetch(`${Theme.routes.cart_url}.js`, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Cart request failed: ${response.status}`);
  return response.json();
}

/**
 * Works out which gift lines to add and remove for the given cart.
 * @param {{ items: CartItem[] }} cart
 */
function planChanges(cart) {
  const subtotal = cart.items.reduce((sum, item) => (isGiftLine(item) ? sum : sum + item.final_line_price), 0);

  /** @type {Record<string, number>} */
  const updates = {};
  /** @type {{ id: number, quantity: number, properties: Record<string, string> }[]} */
  const additions = [];

  for (const gift of gifts) {
    const lines = cart.items.filter((item) => isGiftLine(item) && item.variant_id === gift.variantId);
    const unlocked = subtotal >= gift.threshold;

    if (unlocked && lines.length === 0) {
      additions.push({ id: gift.variantId, quantity: 1, properties: { [GIFT_PROPERTY]: GIFT_VALUE } });
      continue;
    }

    lines.forEach((line, index) => {
      const quantity = unlocked && index === 0 ? 1 : 0;
      if (line.quantity !== quantity) updates[line.key] = quantity;
    });
  }

  // Gift lines whose reward was removed from the settings.
  for (const item of cart.items) {
    if (isGiftLine(item) && !gifts.some((gift) => gift.variantId === item.variant_id)) updates[item.key] = 0;
  }

  return { updates, additions };
}

/**
 * Posts one cart mutation and returns the rendered sections from its response.
 * @param {string} url
 * @param {object} payload
 * @param {string[]} sections
 * @returns {Promise<Record<string, string> | undefined>}
 */
async function mutate(url, payload, sections) {
  const body = JSON.stringify({ ...payload, sections: sections.join(','), sections_url: window.location.pathname });
  const response = await fetch(url, fetchConfig('json', { body }));
  const data = await response.json();
  if (!response.ok || data?.status >= 400) throw new Error(data?.description || data?.message || 'Gift update failed');
  return data?.sections ?? undefined;
}

async function reconcile() {
  if (gifts.length === 0) return;

  const cart = await fetchCart();
  const { updates, additions } = planChanges(cart);
  const hasUpdates = Object.keys(updates).length > 0;
  if (!hasUpdates && additions.length === 0) return;

  const sectionIds = cartSectionIds();
  const deferred = CartLinesUpdateEvent.createPromise();
  // One event covers the whole reconcile; it is typed by the user-visible change (a gift appearing).
  const event =
    additions.length > 0
      ? new CartLinesUpdateEvent({
          action: 'add',
          context: 'cart',
          lines: additions.map((addition) => ({ merchandiseId: String(addition.id), quantity: addition.quantity })),
          promise: deferred.promise,
        })
      : new CartLinesUpdateEvent({
          action: 'remove',
          context: 'cart',
          lines: Object.entries(updates).map(([id, quantity]) => ({ id, quantity })),
          promise: deferred.promise,
        });
  ownEvents.add(event);
  document.dispatchEvent(event);

  try {
    /** @type {Record<string, string> | undefined} */
    let sections;
    if (hasUpdates) sections = await mutate(`${Theme.routes.cart_update_url}.js`, { updates }, sectionIds);
    if (additions.length > 0) sections = await mutate(Theme.routes.cart_add_url, { items: additions }, sectionIds);

    const updatedCart = await fetchCart();
    deferred.resolve({
      cart: CartLinesUpdateEvent.createCartFromAjaxResponse(updatedCart),
      detail: {
        sections,
        items: updatedCart.items,
        itemCount: updatedCart.item_count,
        source: 'cart-gifts',
        didError: false,
      },
    });
  } catch (error) {
    deferred.reject(error);
    throw error;
  }
}

function scheduleReconcile() {
  queue = queue.then(reconcile).catch((error) => {
    if (error?.name !== 'AbortError') console.warn('[cart-gifts]', error);
  });
}

/** @param {Event & { promise?: Promise<{ detail?: { didError?: boolean } }> }} event */
function onCartLinesUpdate(event) {
  if (ownEvents.has(event)) return;

  event.promise
    ?.then(({ detail }) => {
      if (detail?.didError) return;
      scheduleReconcile();
    })
    .catch(() => {});
}

if (gifts.length > 0) {
  document.addEventListener(StandardEvents.cartLinesUpdate, onCartLinesUpdate);
  scheduleReconcile();
}
