import { Component } from '@theme/component';

/**
 * Lazily plays/pauses the "Formula video hero" background video(s) as they
 * near the viewport. Only the `<video>` matching the active desktop/mobile
 * CSS breakpoint ever intersects (the other is `display: none`), so this
 * naturally also prevents loading the wrong breakpoint's video.
 *
 * @typedef {object} Refs
 * @property {HTMLVideoElement[]} [videos] - The background video element(s).
 *
 * @extends Component<Refs>
 */
export class FormulaVideoMedia extends Component {
  /** @type {IntersectionObserver | undefined} */
  observer;

  connectedCallback() {
    super.connectedCallback();

    const { videos } = this.refs;
    if (!videos?.length) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const videoElement = entry.target;
          if (!(videoElement instanceof HTMLVideoElement)) continue;
          if (videoElement.dataset.autoplay !== 'true') continue;

          if (entry.isIntersecting) {
            videoElement.play().catch(() => {});
          } else {
            videoElement.pause();
          }
        }
      },
      { rootMargin: '200px' }
    );

    for (const videoElement of videos) this.observer.observe(videoElement);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.observer?.disconnect();
    this.observer = undefined;
  }
}

if (!customElements.get('formula-video-media')) {
  customElements.define('formula-video-media', FormulaVideoMedia);
}
