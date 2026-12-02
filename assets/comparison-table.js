import { Component } from '@theme/component';

/**
 * A custom element wrapping the comparison-table's horizontally scrolling
 * card track. Prev/next just scroll by one card's width; the featured/hover
 * card swap is handled entirely in CSS (:hover / .is-default-highlighted),
 * so no JS is needed for that part.
 *
 * @typedef {Object} Refs
 * @property {HTMLElement} track
 *
 * @extends {Component<Refs>}
 */
class ComparisonTable extends Component {
  requiredRefs = ['track'];

  /**
   * @param {Event} [event]
   */
  prev(event) {
    event?.preventDefault();
    this.#scrollByCard(-1);
  }

  /**
   * @param {Event} [event]
   */
  next(event) {
    event?.preventDefault();
    this.#scrollByCard(1);
  }

  /**
   * @param {number} direction
   */
  #scrollByCard(direction) {
    const { track } = this.refs;
    const card = track.querySelector(':scope > .comparison-card');
    const amount = card instanceof HTMLElement ? card.getBoundingClientRect().width : track.clientWidth;
    track.scrollBy({ left: direction * amount, behavior: 'smooth' });
  }
}

if (!customElements.get('comparison-table')) {
  customElements.define('comparison-table', ComparisonTable);
}
