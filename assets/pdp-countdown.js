import { Component } from '@theme/component';

/**
 * Countdown for the product page stock bar (blocks/pdp-stock-bar.liquid).
 *
 * - `data-mode="evergreen"`: each visitor gets a deadline `data-hours` from their first view, kept in
 *   localStorage per block (`data-key`) and restarted once it has passed.
 * - `data-mode="fixed"`: counts down to `data-end` ("YYYY-MM-DD HH:MM", visitor's local time).
 * With `data-hide-when-ended` the countdown hides after a fixed end date passes.
 *
 * @typedef {object} Refs
 * @property {HTMLElement} time - Element that shows the remaining time.
 *
 * @extends {Component<Refs>}
 */
class PdpCountdown extends Component {
  requiredRefs = ['time'];

  /** @type {number | undefined} */
  #timer;

  /** @type {number} */
  #deadline = 0;

  connectedCallback() {
    super.connectedCallback();
    this.#deadline = this.#resolveDeadline();
    this.#tick();
    window.clearInterval(this.#timer);
    this.#timer = window.setInterval(this.#tick, 1000);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearInterval(this.#timer);
    this.#timer = undefined;
  }

  /** @returns {number} Deadline as a timestamp, or 0 when none is valid. */
  #resolveDeadline() {
    const { mode, end, key } = this.dataset;

    if (mode === 'fixed') {
      const timestamp = Date.parse((end ?? '').trim().replace(' ', 'T'));
      return Number.isFinite(timestamp) ? timestamp : 0;
    }

    const hours = Number(this.dataset.hours);
    if (!Number.isFinite(hours) || hours <= 0) return 0;

    const storageKey = `pdp-countdown:${key}:${hours}`;
    const now = Date.now();
    let stored = 0;
    try {
      stored = Number(localStorage.getItem(storageKey)) || 0;
    } catch {
      stored = 0;
    }

    if (stored > now) return stored;

    const deadline = now + hours * 3600 * 1000;
    try {
      localStorage.setItem(storageKey, String(deadline));
    } catch {
      // Storage unavailable (private mode): the timer still runs for this page view.
    }
    return deadline;
  }

  #tick = () => {
    let remaining = Math.max(0, this.#deadline - Date.now());

    if (remaining === 0 && this.dataset.mode === 'evergreen' && this.#deadline > 0) {
      this.#deadline = this.#resolveDeadline();
      remaining = Math.max(0, this.#deadline - Date.now());
    }

    if (remaining === 0) {
      window.clearInterval(this.#timer);
      if (this.hasAttribute('data-hide-when-ended')) this.hidden = true;
    }

    const totalSeconds = Math.floor(remaining / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (/** @type {number} */ value) => String(value).padStart(2, '0');

    this.refs.time.textContent = `${days > 0 ? `${days}d ` : ''}${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  };
}

if (!customElements.get('pdp-countdown')) {
  customElements.define('pdp-countdown', PdpCountdown);
}
