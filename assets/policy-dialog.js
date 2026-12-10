import { DialogComponent } from '@theme/dialog';

/**
 * Opens the policy dialog (blocks/pdp-subscription-note.liquid) when a link inside the terms
 * text is clicked, instead of leaving the product page. Without JavaScript the link still goes
 * to its own URL. Dialog behavior (scroll lock, Escape, outside click, close) comes from DialogComponent.
 */
class PolicyDialog extends DialogComponent {
  /** @type {AbortController | null} */
  #controller = null;

  connectedCallback() {
    super.connectedCallback();
    this.#controller = new AbortController();
    this.addEventListener('click', this.#handleLinkClick, { signal: this.#controller.signal });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#controller?.abort();
    this.#controller = null;
  }

  /** @param {MouseEvent} event */
  #handleLinkClick = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (!(event.target instanceof Element)) return;

    const link = event.target.closest('[data-policy-trigger] a');
    if (!link) return;

    event.preventDefault();
    this.showDialog();
  };
}

if (!customElements.get('policy-dialog')) customElements.define('policy-dialog', PolicyDialog);
