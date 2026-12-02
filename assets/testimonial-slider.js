import { Component } from '@theme/component';

/**
 * A custom element that shows one of its nested slides at a time, with a
 * counter and prev/next controls to cycle between them.
 *
 * @typedef {Object} Refs
 * @property {HTMLElement} track
 * @property {HTMLElement} counterCurrent
 * @property {HTMLElement} counterTotal
 * @property {HTMLButtonElement} prevButton
 * @property {HTMLButtonElement} nextButton
 *
 * @extends {Component<Refs>}
 */
class TestimonialSlider extends Component {
  requiredRefs = ['track', 'counterCurrent', 'counterTotal'];

  /** @type {number} */
  #activeIndex = 0;

  connectedCallback() {
    super.connectedCallback();
    this.#render();
  }

  get #slides() {
    // Exclude <style> tags that render as siblings of each nested block
    // (e.g. a group's own contrast-override color scoping).
    return /** @type {HTMLElement[]} */ (
      Array.from(this.refs.track.children).filter((child) => child.tagName !== 'STYLE')
    );
  }

  /**
   * @param {Event} [event]
   */
  prev(event) {
    event?.preventDefault();
    const total = this.#slides.length;
    if (total === 0) return;
    this.#activeIndex = (this.#activeIndex - 1 + total) % total;
    this.#render();
  }

  /**
   * @param {Event} [event]
   */
  next(event) {
    event?.preventDefault();
    const total = this.#slides.length;
    if (total === 0) return;
    this.#activeIndex = (this.#activeIndex + 1) % total;
    this.#render();
  }

  #render() {
    const slides = this.#slides;

    this.refs.track.classList.add('testimonial-slider__track--active');

    slides.forEach((slide, index) => {
      const isActive = index === this.#activeIndex;
      slide.classList.toggle('is-active', isActive);
      slide.setAttribute('aria-hidden', String(!isActive));
    });

    this.refs.counterCurrent.textContent = String(this.#activeIndex + 1).padStart(2, '0');
    this.refs.counterTotal.textContent = String(slides.length).padStart(2, '0');
  }
}

if (!customElements.get('testimonial-slider')) {
  customElements.define('testimonial-slider', TestimonialSlider);
}
