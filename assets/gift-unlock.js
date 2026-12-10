/**
 * Switches gift tiles between locked and unlocked as soon as a variant is picked, without waiting for the
 * section re-render. Reads variant prices (cents) from `data-variant-prices` and each tile's threshold from
 * `data-unlock-cents`. The server-rendered state that <variant-refresh> morphs in afterwards matches this.
 * <subscription-discount> calls setPriceFactor() so thresholds compare against the discounted price.
 */
class GiftUnlock extends HTMLElement {
  /** @type {AbortController | null} */
  #controller = null;
  #factor = 1;
  /** @type {string | undefined} */
  #variantId;

  connectedCallback() {
    const section = this.closest('.shopify-section, dialog');
    if (!section) return;

    this.#controller = new AbortController();
    section.addEventListener('change', this.#handleChange, { signal: this.#controller.signal });
  }

  disconnectedCallback() {
    this.#controller?.abort();
    this.#controller = null;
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
   * Multiplies variant prices before comparing them with tile thresholds, then refreshes the tiles.
   * @param {number} factor - e.g. 0.39 while a 61% subscription discount is ticked
   */
  setPriceFactor(factor) {
    this.#factor = Number.isFinite(factor) && factor >= 0 ? factor : 1;
    this.#update();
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
    if (!variantId) return;

    const base = this.#prices[variantId];
    if (typeof base !== 'number') return;
    const price = Math.round(base * this.#factor);

    for (const tile of this.querySelectorAll('[data-unlock-cents]')) {
      const unlocked = price >= Number(tile.getAttribute('data-unlock-cents') || 0);
      if (tile.classList.contains('pdp-gift-tile--unlocked') === unlocked) continue;
      tile.classList.toggle('pdp-gift-tile--unlocked', unlocked);
      tile.classList.toggle('pdp-gift-tile--locked', !unlocked);
    }
  }
}

if (!customElements.get('gift-unlock')) {
  customElements.define('gift-unlock', GiftUnlock);
}
