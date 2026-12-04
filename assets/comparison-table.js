import { Component } from '@theme/component';

/**
 * A custom element wrapping the comparison-table's horizontally scrolling
 * card track. Prev/next scroll by one card's width, dots jump to a card, and
 * the arrows' disabled state and the active dot follow the scroll position.
 * The featured/hover card swap is handled entirely in CSS.
 *
 * @typedef {Object} Refs
 * @property {HTMLElement} track
 * @property {HTMLButtonElement[]} [prevButtons]
 * @property {HTMLButtonElement[]} [nextButtons]
 * @property {HTMLButtonElement[]} [dots]
 *
 * @extends {Component<Refs>}
 */
class ComparisonTable extends Component {
  requiredRefs = ['track'];

  /** @type {AbortController | undefined} */
  #controller;

  /** @type {number} */
  #frame = 0;

  connectedCallback() {
    super.connectedCallback();
    this.#bind();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#bind();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#controller?.abort();
    cancelAnimationFrame(this.#frame);
  }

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
   * @param {Event} event
   */
  goTo(event) {
    const target = event.currentTarget;
    if (!(target instanceof HTMLElement)) return;

    const index = Number(target.dataset.index);
    const cards = this.#cards();
    const card = cards[index];
    if (!card) return;

    const { track } = this.refs;
    track.scrollTo({ left: card.offsetLeft - (cards[0]?.offsetLeft ?? 0), behavior: 'smooth' });
  }

  #bind() {
    this.#controller?.abort();
    this.#controller = new AbortController();
    const { signal } = this.#controller;

    this.refs.track.addEventListener('scroll', () => this.#scheduleSync(), { passive: true, signal });
    window.addEventListener('resize', () => this.#scheduleSync(), { passive: true, signal });
    this.#sync();
  }

  #scheduleSync() {
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => this.#sync());
  }

  #sync() {
    const { track, prevButtons = [], nextButtons = [], dots = [] } = this.refs;
    const maxScroll = track.scrollWidth - track.clientWidth;
    const atStart = track.scrollLeft <= 1;
    const atEnd = track.scrollLeft >= maxScroll - 1;

    for (const button of prevButtons) button.disabled = atStart;
    for (const button of nextButtons) button.disabled = atEnd;

    if (!dots.length) return;

    const cardWidth = this.#cards()[0]?.getBoundingClientRect().width || track.clientWidth;
    const active = atEnd ? dots.length - 1 : Math.round(track.scrollLeft / cardWidth);

    dots.forEach((dot, index) => {
      if (index === active) {
        dot.setAttribute('aria-current', 'true');
      } else {
        dot.removeAttribute('aria-current');
      }
    });
  }

  /**
   * @returns {HTMLElement[]}
   */
  #cards() {
    return /** @type {HTMLElement[]} */ (Array.from(this.refs.track.querySelectorAll(':scope > .comparison-card')));
  }

  /**
   * @param {number} direction
   */
  #scrollByCard(direction) {
    const { track } = this.refs;
    const card = this.#cards()[0];
    const amount = card ? card.getBoundingClientRect().width : track.clientWidth;
    track.scrollBy({ left: direction * amount, behavior: 'smooth' });
  }
}

if (!customElements.get('comparison-table')) {
  customElements.define('comparison-table', ComparisonTable);
}
