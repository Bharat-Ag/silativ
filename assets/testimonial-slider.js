import { Component } from '@theme/component';

/**
 * A custom element that shows one of its nested slides at a time, with a
 * counter and prev/next controls to cycle between them. With
 * data-transition="slide" the track is a scroll-snap strip: arrows scroll it
 * smoothly, swiping works natively, and the counter follows the scroll.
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

  /** @type {AbortController | undefined} */
  #controller;

  /** @type {number | undefined} */
  #scrollFrame;

  get #isSlide() {
    return this.dataset.transition === 'slide';
  }

  connectedCallback() {
    super.connectedCallback();
    this.#bind();
    this.#render();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#bind();
    this.#render();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#controller?.abort();
    if (this.#scrollFrame) cancelAnimationFrame(this.#scrollFrame);
    clearTimeout(this.#releaseTimer);
  }

  #bind() {
    this.#controller?.abort();
    this.#controller = new AbortController();
    if (!this.#isSlide) return;
    const { signal } = this.#controller;
    const { track } = this.refs;

    // Keep the counter in sync with swipes. While an arrow-driven scroll runs,
    // the counter already shows the target, so passing slides are ignored.
    track.addEventListener(
      'scroll',
      () => {
        if (this.#scrollFrame) cancelAnimationFrame(this.#scrollFrame);
        this.#scrollFrame = requestAnimationFrame(() => {
          if (this.#targetLeft !== undefined) {
            if (Math.abs(track.scrollLeft - this.#targetLeft) < 2) this.#release();
            return;
          }
          const index = this.#nearestIndex();
          if (index !== this.#activeIndex) {
            this.#activeIndex = index;
            this.#render(false);
          }
        });
      },
      { signal, passive: true }
    );
    track.addEventListener('scrollend', () => this.#release(), { signal });
  }

  /** @type {number | undefined} */
  #targetLeft;

  /** @type {number | undefined} */
  #releaseTimer;

  #release() {
    this.#targetLeft = undefined;
    clearTimeout(this.#releaseTimer);
  }

  /** Index of the slide whose start is closest to the current scroll position. */
  #nearestIndex() {
    const slides = this.#slides;
    const first = slides[0];
    if (!first) return 0;
    const position = Math.abs(this.refs.track.scrollLeft);
    let best = 0;
    let bestDistance = Infinity;
    slides.forEach((slide, index) => {
      const distance = Math.abs(Math.abs(slide.offsetLeft - first.offsetLeft) - position);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    return best;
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

  /**
   * @param {boolean} [scroll] Scroll the track to the active slide (slide transition).
   */
  #render(scroll = true) {
    const slides = this.#slides;

    if (this.#isSlide && scroll) {
      const { track } = this.refs;
      const target = slides[this.#activeIndex];
      const first = slides[0];
      if (target && first) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        // offsetLeft difference is negative in RTL, matching RTL scrollLeft.
        const left = target.offsetLeft - first.offsetLeft;
        if (Math.abs(track.scrollLeft - left) > 1) {
          this.#targetLeft = left;
          clearTimeout(this.#releaseTimer);
          // Fallback for browsers without scrollend.
          this.#releaseTimer = setTimeout(() => this.#release(), 1500);
          track.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' });
        }
      }
    }

    this.refs.track.classList.add('testimonial-slider__track--active');

    slides.forEach((slide, index) => {
      const isActive = index === this.#activeIndex;
      slide.classList.toggle('is-active', isActive);
      slide.setAttribute('aria-hidden', String(!isActive));
      slide.toggleAttribute('inert', !isActive);
    });

    this.refs.counterCurrent.textContent = String(this.#activeIndex + 1).padStart(2, '0');
    this.refs.counterTotal.textContent = String(slides.length).padStart(2, '0');
  }
}

if (!customElements.get('testimonial-slider')) {
  customElements.define('testimonial-slider', TestimonialSlider);
}
