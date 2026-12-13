// RO Survivors: optional master-volume bridge for the private Enroth game portal.
// Standalone play keeps its original audio and volume preferences unchanged.
(() => {
  'use strict';
  if (window.parent === window) return;

  const TYPE = 'enroth:master-audio';
  const ACK = 'enroth:master-audio:ack';
  const PORTAL = 'https://mm.martie0906.workers.dev';
  function allowed(origin) {
    if (origin === PORTAL) return true;
    try {
      const parent = new URL(origin);
      const here = new URL(location.href);
      return here.hostname === '127.0.0.1' &&
        parent.protocol === 'http:' && parent.hostname === '127.0.0.1';
    } catch { return false; }
  }

  let master = 1;
  const audioNodes = new Set();
  const logicalMedia = new WeakMap();
  const mediaElements = new Set();
  const mediaProto = window.HTMLMediaElement?.prototype;
  const volumeDescriptor = mediaProto &&
    Object.getOwnPropertyDescriptor(mediaProto, 'volume');

  // Route the output of any Web Audio graph through one gain node per context.
  // Install before the game's module scripts create their audio contexts.
  const nodeProto = window.AudioNode?.prototype;
  const nativeConnect = nodeProto?.connect;
  const byContext = new WeakMap();
  if (typeof nativeConnect === 'function') {
    nodeProto.connect = function (destination, ...args) {
      if (this.context && destination === this.context.destination) {
        let gain = byContext.get(this.context);
        if (!gain) {
          gain = this.context.createGain();
          gain.gain.value = master;
          nativeConnect.call(gain, this.context.destination);
          byContext.set(this.context, gain);
          audioNodes.add(gain);
        }
        nativeConnect.call(this, gain, ...args);
        return destination;
      }
      return nativeConnect.call(this, destination, ...args);
    };
  }

  function applyMedia(media) {
    if (!volumeDescriptor?.get || !volumeDescriptor.set) return;
    if (!logicalMedia.has(media)) {
      logicalMedia.set(media, volumeDescriptor.get.call(media));
    }
    mediaElements.add(media);
    volumeDescriptor.set.call(media, logicalMedia.get(media) * master);
  }

  if (mediaProto && volumeDescriptor?.configurable &&
      volumeDescriptor.get && volumeDescriptor.set) {
    Object.defineProperty(mediaProto, 'volume', {
      configurable: true,
      enumerable: volumeDescriptor.enumerable,
      get() {
        return logicalMedia.has(this)
          ? logicalMedia.get(this)
          : volumeDescriptor.get.call(this);
      },
      set(volume) {
        const level = Number(volume);
        const safe = Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0;
        logicalMedia.set(this, safe);
        mediaElements.add(this);
        volumeDescriptor.set.call(this, safe * master);
      }
    });
    const nativePlay = mediaProto.play;
    if (typeof nativePlay === 'function') {
      mediaProto.play = function (...args) {
        applyMedia(this);
        return nativePlay.apply(this, args);
      };
    }
    document.addEventListener('play', event => {
      if (event.target instanceof HTMLMediaElement) applyMedia(event.target);
    }, true);
  }

  function applyVolume() {
    for (const node of audioNodes) node.gain.value = master;
    for (const media of mediaElements) applyMedia(media);
    for (const media of document.querySelectorAll('audio,video')) applyMedia(media);
  }

  window.addEventListener('message', event => {
    if (event.source !== window.parent || !allowed(event.origin)) return;
    const message = event.data;
    if (!message || message.type !== TYPE ||
        typeof message.enabled !== 'boolean' ||
        !Number.isFinite(message.level) ||
        message.level < 0 || message.level > 1) return;

    master = message.enabled ? message.level : 0;
    applyVolume();
    window.parent.postMessage({
      type: ACK,
      bridge: 'ro-audio-v1',
      enabled: message.enabled,
      level: message.level,
      webAudio: typeof nativeConnect === 'function',
      htmlMedia: !!volumeDescriptor?.set
    }, event.origin);
  });
})();
