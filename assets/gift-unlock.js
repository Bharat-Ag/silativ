/**
 * Switches gift tiles between locked and unlocked as soon as a variant is picked, without waiting for the
 * section re-render. Reads variant prices (cents) from `data-variant-prices` and each tile's threshold from
 * `data-unlock-cents`. The server-rendered state that <variant-refresh> morphs in afterwards matches this.
 */
class GiftUnlock extends HTMLElement {
  /** @type {AbortController | null} */
  #controller = null;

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

    const price = this.#prices[variantId];
    if (typeof price !== 'number') return;

    for (const tile of this.querySelectorAll('[data-unlock-cents]')) {
      const unlocked = price >= Number(tile.getAttribute('data-unlock-cents') || 0);
      tile.classList.toggle('pdp-gift-tile--unlocked', unlocked);
      tile.classList.toggle('pdp-gift-tile--locked', !unlocked);
    }
  };
}

if (!customElements.get('gift-unlock')) {
  customElements.define('gift-unlock', GiftUnlock);
}
