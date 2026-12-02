import { Component } from '@theme/component';

/**
 * A custom element wrapping a set of accordion-style tabs: opening one tab
 * closes the others (single-open accordion). Each tab's own image is nested
 * inside its <details> and shown/hidden via native open/close semantics
 * (absolutely positioned via CSS into the image column), so no JS is needed
 * for that part.
 *
 * @typedef {Object} Refs
 * @property {HTMLDetailsElement[]} tabs
 *
 * @extends {Component<Refs>}
 */
class TechTabs extends Component {
  connectedCallback() {
    super.connectedCallback();
    const tabs = this.refs.tabs ?? [];

    tabs.forEach((tab) => {
      const summary = tab.querySelector('summary');

      // Block the native close up front when this tab is already open, so
      // clicking an open row never closes-then-reopens (which jitters).
      summary?.addEventListener('click', (event) => {
        if (tab.open) event.preventDefault();
      });

      tab.addEventListener('toggle', () => this.#handleToggle(tab));
    });

    // Guarantee one tab is open on load, even if none were marked open by default.
    if (tabs.length > 0 && !tabs.some((tab) => tab.open)) {
      tabs[0].open = true;
    }
  }

  /**
   * @param {HTMLDetailsElement} tab
   */
  #handleToggle(tab) {
    if (!tab.open) return;

    const tabs = this.refs.tabs ?? [];
    tabs.forEach((other) => {
      if (other !== tab) other.open = false;
    });
  }
}

if (!customElements.get('tech-tabs')) {
  customElements.define('tech-tabs', TechTabs);
}
