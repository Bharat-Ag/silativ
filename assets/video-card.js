import { Component } from '@theme/component';

/**
 * Poster card that plays its video in a native modal dialog (data-play-mode
 * "popup") or inside the card ("inline"). The player is only inserted on play
 * (and removed on close / end) so nothing loads or keeps playing in the
 * background. data-muted / data-loop / data-controls apply to native videos;
 * YouTube and Vimeo get the same options through their embed URL.
 *
 * @typedef {Object} Refs
 * @property {HTMLDialogElement} [dialog]
 * @property {HTMLElement} [player]
 * @property {HTMLElement} [inline]
 * @property {HTMLButtonElement} [trigger]
 * @property {HTMLTemplateElement} [source]
 *
 * @extends {Component<Refs>}
 */
class VideoCard extends Component {
  /** @type {AbortController | undefined} */
  #controller;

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
  }

  /**
   * @param {Event} [event]
   */
  open(event) {
    event?.preventDefault();
    const { dialog, player, inline, source } = this.refs;
    if (!(source instanceof HTMLTemplateElement)) return;

    if (this.dataset.playMode === 'inline') {
      if (!inline) return;
      inline.replaceChildren(source.content.cloneNode(true));
      inline.hidden = false;
      this.#start(inline);
      return;
    }

    if (!(dialog instanceof HTMLDialogElement) || !player) return;
    player.replaceChildren(source.content.cloneNode(true));
    dialog.showModal();
    this.#start(player);
  }

  /**
   * @param {Event} [event]
   */
  close(event) {
    event?.preventDefault();
    this.refs.dialog?.close();
  }

  /** Restores the poster after inline playback. */
  reset() {
    const { inline, trigger } = this.refs;
    if (!inline || inline.hidden) return;
    inline.hidden = true;
    inline.replaceChildren();
    trigger?.focus();
  }

  /**
   * Applies the playback options to a native video and starts it.
   * @param {HTMLElement} container
   */
  #start(container) {
    const video = container.querySelector('video');
    if (!video) {
      container.querySelector('iframe')?.focus();
      return;
    }
    video.muted = this.dataset.muted === 'true';
    video.loop = this.dataset.loop === 'true';
    video.controls = this.dataset.controls !== 'false';
    if (this.dataset.playMode === 'inline' && !video.loop) {
      video.addEventListener('ended', () => this.reset(), { once: true });
    }
    if (!video.controls) {
      // Without controls, a click toggles pause so playback can still be stopped.
      video.addEventListener('click', () => (video.paused ? video.play() : video.pause()));
    }
    video.focus();
    video.play().catch(() => {});
  }

  #bind() {
    this.#controller?.abort();
    this.#controller = new AbortController();
    const { signal } = this.#controller;
    const { dialog, inline } = this.refs;

    if (inline) {
      this.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape') this.reset();
        },
        { signal }
      );
    }

    if (!(dialog instanceof HTMLDialogElement)) return;

    dialog.addEventListener('close', () => this.refs.player?.replaceChildren(), { signal });
    dialog.addEventListener(
      'click',
      (event) => {
        if (event.target === dialog) dialog.close();
      },
      { signal }
    );
  }
}

if (!customElements.get('video-card')) {
  customElements.define('video-card', VideoCard);
}
