import { morph } from '@theme/morph';
import { Component } from '@theme/component';
import { StandardEvents } from '@shopify/events';

/**
 * Re-renders its children from the section HTML that the variant picker fetches on a variant change.
 * Wrap variant-dependent Liquid output in `<variant-refresh data-key="<unique block id>">`; the matching
 * element in the fetched HTML (same tag and data-key) replaces the current children.
 */
class VariantRefresh extends Component {
  /** @type {Element | null} */
  #section = null;

  connectedCallback() {
    super.connectedCallback();
    this.#section = this.closest('.shopify-section, dialog');
    this.#section?.addEventListener(StandardEvents.productSelect, this.#handleProductSelect);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#section?.removeEventListener(StandardEvents.productSelect, this.#handleProductSelect);
    this.#section = null;
  }

  /** @param {Event & { promise?: Promise<{ detail?: { html?: Document } }> }} event */
  #handleProductSelect = (event) => {
    if (!(event.target instanceof Element) || event.target.closest('product-card')) return;

    event.promise
      ?.then(({ detail }) => {
        const key = this.dataset.key;
        if (!detail?.html || !key) return;

        const next = detail.html.querySelector(`variant-refresh[data-key="${CSS.escape(key)}"]`);
        if (next) morph(this, next, { childrenOnly: true });
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') console.warn('[variant-refresh] Event promise rejected:', error);
      });
  };
}

if (!customElements.get('variant-refresh')) {
  customElements.define('variant-refresh', VariantRefresh);
}
