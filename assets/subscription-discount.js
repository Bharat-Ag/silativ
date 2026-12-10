import { formatMoney } from '@theme/money-formatting';

/**
 * Product page "automatic refills" checkbox in price-discount mode (blocks/pdp-subscription.liquid).
 * While checked, every price marked `data-sub-price-cents` (radio labels: `data-sub-aria-cents`) in the
 * section gets `data-percent` more points of saving against its compare-at price (`data-sub-compare-cents`):
 * 40% off €99,90 plus 10 becomes 50% off, €49,95. Without a compare-at price it takes the percent off the price.
 * An element's `data-sub-points` (variant metafield custom.subscription_discount) overrides `data-percent`.
 * Savings badges (`data-sub-badge-template`) recount against that price and <gift-unlock> tiles
 * compare their thresholds with it. Section re-renders on variant change reset the markup to full
 * prices, so a MutationObserver re-applies the current state; the state is kept per block so it
 * survives the checkbox itself being morphed.
 *
 * With selling plans (`data-plans`: { [variantId]: { plan, price, planPrice } }, cents) the checkbox submits
 * the selected variant's plan as `selling_plan`, and a ticked price that matches a variant's price shows that
 * plan's real price instead of the percent calculation, so the page matches cart and checkout.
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

    // Variant picks update the form's variant id; re-sync the submitted plan after they settle.
    section.addEventListener('change', this.#schedule, { signal: this.#controller.signal });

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

  /** @returns {Record<string, { plan: number, price: number, planPrice: number }>} */
  get #plans() {
    try {
      return JSON.parse(this.dataset.plans || '{}');
    } catch {
      return {};
    }
  }

  /** Points the checkbox at the selected variant's selling plan (kept unchanged when it has none). */
  #syncPlan() {
    const input = this.#input;
    if (!input || input.name !== 'selling_plan') return;
    const form = this.dataset.formId ? document.getElementById(this.dataset.formId) : null;
    const field = form?.querySelector('input[name="id"]');
    const variantId = field instanceof HTMLInputElement ? field.value : '';
    const plan = this.#plans[variantId]?.plan;
    if (plan && input.value !== String(plan)) input.value = String(plan);
  }

  /** @returns {HTMLInputElement | null} */
  get #input() {
    const input = this.querySelector('input[type="checkbox"]');
    return input instanceof HTMLInputElement ? input : null;
  }

  /**
   * Extra saving points while ticked, else 0.
   * @param {number | string | null} [own] - the variant's own points; empty uses the block's `data-percent`
   */
  points(own) {
    if (!this.#input?.checked) return 0;
    const value = own === undefined || own === null || own === '' ? this.dataset.percent : own;
    return Math.min(Math.max(Number(value) || 0, 0), 100);
  }

  /**
   * Price for the current checkbox state.
   * @param {number} price - full price in cents
   * @param {number} [compare] - compare-at price in cents
   * @param {number | string | null} [own] - the variant's own extra points
   * @returns {number}
   */
  adjust(price, compare = 0, own) {
    if (this.#input?.checked && Number.isFinite(price)) {
      for (const entry of Object.values(this.#plans)) {
        if (entry.price === price) return entry.planPrice;
      }
    }
    const points = this.points(own);
    if (!points || !Number.isFinite(price)) return price;
    if (compare > price) {
      const saving = Math.round(((compare - price) * 100) / compare);
      return Math.round((compare * (100 - Math.min(saving + points, 100))) / 100);
    }
    return Math.round((price * (100 - points)) / 100);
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
    this.#syncPlan();

    const format = this.dataset.moneyFormat || '{{amount}}';
    const currency = this.dataset.currency || 'EUR';
    /** @param {number} cents */
    const money = (cents) => formatMoney(cents, format, currency);
    /**
     * @param {Element} element
     * @param {string} attribute - attribute holding the full price in cents
     */
    const priceOf = (element, attribute) =>
      this.adjust(
        Number(element.getAttribute(attribute)),
        Number(element.getAttribute('data-sub-compare-cents')) || 0,
        element.getAttribute('data-sub-points')
      );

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
      const percent = compare > price ? Math.round(((compare - price) * 100) / compare) : 0;
      const text = (badge.getAttribute('data-sub-badge-template') || '').replace('[percent]', String(percent));
      if (badge.textContent !== text) badge.textContent = text;
      badge.toggleAttribute('hidden', percent <= 0);
    }

    for (const element of section.querySelectorAll('gift-unlock')) {
      /** @type {HTMLElement & { setPriceAdjust?: (adjust: (price: number, compare?: number, points?: number | null) => number) => void }} */ (
        element
      ).setPriceAdjust?.((price, compare, points) => this.adjust(price, compare, points));
    }
  }
}

if (!customElements.get('subscription-discount')) {
  customElements.define('subscription-discount', SubscriptionDiscount);
}
