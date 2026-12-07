import { Component } from '@theme/component';

/**
 * Poster card that opens its video in a native modal dialog. The player is
 * only inserted when the dialog opens (and removed when it closes) so nothing
 * loads or keeps playing in the background.
 *
 * @typedef {Object} Refs
 * @property {HTMLDialogElement} [dialog]
 * @property {HTMLElement} [player]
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
    const { dialog, player, source } = this.refs;
    if (!(dialog instanceof HTMLDialogElement) || !player || !(source instanceof HTMLTemplateElement)) return;

    player.replaceChildren(source.content.cloneNode(true));
    dialog.showModal();
    player.querySelector('video')?.play().catch(() => {});
  }

  /**
   * @param {Event} [event]
   */
  close(event) {
    event?.preventDefault();
    this.refs.dialog?.close();
  }

  #bind() {
    this.#controller?.abort();
    this.#controller = new AbortController();
    const { signal } = this.#controller;
    const { dialog } = this.refs;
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
