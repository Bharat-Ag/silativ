import { formatMoney } from '@theme/money-formatting';

/**
 * Product page "automatic refills" checkbox in price-discount mode (blocks/pdp-subscription.liquid).
 * While checked, every price marked `data-sub-price-cents` in the section shows `data-percent` less,
 * savings badges (`data-sub-badge-template`) recount against that price and <gift-unlock> tiles
 * compare their thresholds with it. Section re-renders on variant change reset the markup to full
 * prices, so a MutationObserver re-applies the current state; the state is kept per block so it
 * survives the checkbox itself being morphed.
 */

/** @type {Map<string, boolean>} */
const checkedByBlock = new Map();

class SubscriptionDiscount extends HTMLElement {
  /** @type {AbortController | null} */
  #controller = null;
  /** @type {MutationObserver | null} */
  #observer = null;
  #frame = 0;

  connectedCallback() {
    const section = this.#section;
    const input = this.#input;
    if (!section || !input) return;

    const key = this.dataset.key || '';
    if (checkedByBlock.has(key)) {
      input.checked = Boolean(checkedByBlock.get(key));
    } else {
      checkedByBlock.set(key, input.checked);
    }

    this.#controller = new AbortController();
    input.addEventListener(
      'change',
      () => {
        checkedByBlock.set(key, input.checked);
        this.apply();
      },
      { signal: this.#controller.signal }
    );

    this.#observer = new MutationObserver(this.#schedule);
    this.#observer.observe(section, { childList: true, subtree: true, characterData: true });

    this.apply();
  }

  disconnectedCallback() {
    this.#controller?.abort();
    this.#controller = null;
    this.#observer?.disconnect();
    this.#observer = null;
    cancelAnimationFrame(this.#frame);
  }

  /** @returns {Element | null} */
  get #section() {
    return this.closest('.shopify-section, dialog');
  }

  /** @returns {HTMLInputElement | null} */
  get #input() {
    const input = this.querySelector('input[type="checkbox"]');
    return input instanceof HTMLInputElement ? input : null;
  }

  /** Price multiplier for the current checkbox state, e.g. 0.39 for 61% off. */
  get factor() {
    const percent = Math.min(Math.max(Number(this.dataset.percent) || 0, 0), 100);
    return this.#input?.checked ? 1 - percent / 100 : 1;
  }

  #schedule = () => {
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => this.apply());
  };

  /** Writes discounted (or full) prices into the section. Only changed text is written. */
  apply() {
    const section = this.#section;
    const input = this.#input;
    if (!section || !input) return;

    const key = this.dataset.key || '';
    const wanted = checkedByBlock.get(key);
    if (typeof wanted === 'boolean' && input.checked !== wanted) input.checked = wanted;

    const factor = this.factor;
    const format = this.dataset.moneyFormat || '{{amount}}';
    const currency = this.dataset.currency || 'EUR';
    /** @param {number} cents */
    const money = (cents) => formatMoney(cents, format, currency);
    /**
     * @param {Element} element
     * @param {string} attribute - attribute holding the full price in cents
     */
    const priceOf = (element, attribute) => Math.round(Number(element.getAttribute(attribute)) * factor);

    for (const element of section.querySelectorAll('[data-sub-price-cents]')) {
      const text = money(priceOf(element, 'data-sub-price-cents'));
      if (element.textContent !== text) element.textContent = text;
    }

    for (const element of section.querySelectorAll('[data-sub-aria-template]')) {
      const label = (element.getAttribute('data-sub-aria-template') || '').replace('[price]', money(priceOf(element, 'data-sub-aria-cents')));
      if (element.getAttribute('aria-label') !== label) element.setAttribute('aria-label', label);
    }

    for (const badge of section.querySelectorAll('[data-sub-badge-template]')) {
      const compare = Number(badge.getAttribute('data-sub-compare-cents'));
      const price = priceOf(badge, 'data-sub-badge-cents');
      const percent = compare > price ? Math.floor(((compare - price) * 100) / compare) : 0;
      const text = (badge.getAttribute('data-sub-badge-template') || '').replace('[percent]', String(percent));
      if (badge.textContent !== text) badge.textContent = text;
      badge.toggleAttribute('hidden', percent <= 0);
    }

    for (const element of section.querySelectorAll('gift-unlock')) {
      /** @type {HTMLElement & { setPriceFactor?: (factor: number) => void }} */ (element).setPriceFactor?.(factor);
    }
  }
}

if (!customElements.get('subscription-discount')) {
  customElements.define('subscription-discount', SubscriptionDiscount);
}
