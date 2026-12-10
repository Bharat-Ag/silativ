import { StandardEvents } from '@shopify/events';

/**
 * Switches gift tiles between locked and unlocked as soon as a variant is picked, without waiting for the
 * section re-render. Reads variant prices (cents) from `data-variant-prices` and each tile's threshold from
 * `data-unlock-cents`. The server-rendered state that <variant-refresh> morphs in afterwards matches this.
 * <subscription-discount> calls setPriceAdjust() so thresholds compare against the discounted price;
 * `data-variant-compares` holds the compare-at prices (cents) and `data-variant-points` each variant's own
 * extra saving points (null = the checkbox block's default).
 * A tile is also unlocked when the cart total without gift lines (`data-cart-cents`, kept current on cart
 * updates) already reaches its threshold, whatever variant is picked.
 */
class GiftUnlock extends HTMLElement {
  /** @type {AbortController | null} */
  #controller = null;
  /** @type {(price: number, compare?: number, points?: number | null) => number} */
  #adjust = (price) => price;
  /** @type {string | undefined} */
  #variantId;
  /** @type {number} Cart total in cents, gift lines excluded. */
  #cartCents = 0;
  /** @type {AbortController | null} */
  #cartRequest = null;

  connectedCallback() {
    const section = this.closest('.shopify-section, dialog');
    if (!section) return;

    this.#cartCents = Number(this.dataset.cartCents) || 0;
    this.#controller = new AbortController();
    section.addEventListener('change', this.#handleChange, { signal: this.#controller.signal });
    document.addEventListener(StandardEvents.cartLinesUpdate, this.#handleCartUpdate, {
      signal: this.#controller.signal,
    });
    this.#update();
  }

  disconnectedCallback() {
    this.#controller?.abort();
    this.#controller = null;
    this.#cartRequest?.abort();
    this.#cartRequest = null;
  }

  /** @param {Event & { promise?: Promise<{ detail?: { didError?: boolean } }> }} event */
  #handleCartUpdate = async (event) => {
    try {
      const result = await event.promise;
      if (result?.detail?.didError) return;
    } catch {
      return;
    }
    await this.#refreshCart();
  };

  /** Re-reads the cart total (gift lines excluded); a newer request supersedes an older one. */
  async #refreshCart() {
    this.#cartRequest?.abort();
    const request = new AbortController();
    this.#cartRequest = request;
    try {
      const response = await fetch(`${Theme.routes.cart_url}.js`, {
        headers: { Accept: 'application/json' },
        signal: request.signal,
      });
      if (!response.ok) return;
      /** @type {{ items: { final_line_price: number, properties: Record<string, string> | null }[] }} */
      const cart = await response.json();
      if (request.signal.aborted) return;
      let total = 0;
      for (const item of cart.items) {
        if (!item.properties?._regalo) total += item.final_line_price;
      }
      this.#cartCents = total;
      this.#update();
    } catch (error) {
      if (error?.name !== 'AbortError') console.warn('[gift-unlock]', error);
    }
  }

  /** @returns {Record<string, number>} */
  get #prices() {
    try {
      return JSON.parse(this.dataset.variantPrices || '{}');
    } catch {
      return {};
    }
  }

  /**
   * Sets how variant prices are adjusted before comparing them with tile thresholds, then refreshes the tiles.
   * @param {(price: number, compare?: number, points?: number | null) => number} adjust - returns the displayed price in cents
   */
  setPriceAdjust(adjust) {
    this.#adjust = typeof adjust === 'function' ? adjust : (price) => price;
    this.#update();
  }

  /** @returns {Record<string, number | null>} */
  get #points() {
    try {
      return JSON.parse(this.dataset.variantPoints || '{}');
    } catch {
      return {};
    }
  }

  /** @returns {Record<string, number>} */
  get #compares() {
    try {
      return JSON.parse(this.dataset.variantCompares || '{}');
    } catch {
      return {};
    }
  }

  /** @param {Event} event */
  #handleChange = (event) => {
    const { target } = event;
    let variantId;

    if (target instanceof HTMLInputElement && target.type === 'radio' && target.checked) {
      variantId = target.dataset.variantId;
    } else if (target instanceof HTMLSelectElement) {
      variantId = target.selectedOptions[0]?.dataset.variantId;
    }
    if (!variantId) return;

    this.#variantId = variantId;
    this.#update();
  };

  /** @returns {string | undefined} The picked variant, else the product form's current variant. */
  #currentVariantId() {
    if (this.#variantId) return this.#variantId;
    const section = this.closest('.shopify-section, dialog');
    const radio = section?.querySelector('input[type="radio"][data-variant-id]:checked');
    if (radio instanceof HTMLInputElement) return radio.dataset.variantId;
    const field = section?.querySelector('form[id^="BuyButtons-ProductForm"] input[name="id"]');
    return field instanceof HTMLInputElement ? field.value : undefined;
  }

  #update() {
    const variantId = this.#currentVariantId();
    const base = variantId ? this.#prices[variantId] : undefined;
    const price =
      typeof base === 'number' && variantId
        ? this.#adjust(base, this.#compares[variantId] || 0, this.#points[variantId])
        : 0;

    for (const tile of this.querySelectorAll('[data-unlock-cents]')) {
      const threshold = Number(tile.getAttribute('data-unlock-cents') || 0);
      const unlocked = price >= threshold || this.#cartCents >= threshold;
      if (tile.classList.contains('pdp-gift-tile--unlocked') === unlocked) continue;
      tile.classList.toggle('pdp-gift-tile--unlocked', unlocked);
      tile.classList.toggle('pdp-gift-tile--locked', !unlocked);
    }
  }
}

if (!customElements.get('gift-unlock')) {
  customElements.define('gift-unlock', GiftUnlock);
}
