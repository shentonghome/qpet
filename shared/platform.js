(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QPetPlatform = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Only a host can advertise native capabilities. An iOS host can attach to
  // the same touch surface later without inheriting Android overlay APIs.
  function capabilities(platform, tablet = false) {
    const touch = ['android', 'ios'].includes(platform);
    const desktop = ['win32', 'darwin', 'linux'].includes(platform);
    return {
      platform, touch, desktop, tablet: touch && !!tablet,
      overlay: platform === 'android' && !!tablet,
      tracking: desktop,
      caret: platform === 'win32' || platform === 'darwin',
      passthrough: platform === 'win32' || platform === 'darwin',
      tray: desktop, shortcuts: desktop, remoteChat: desktop
    };
  }

  const scores = Object.freeze(['auto', 'court', 'lake', 'meadow', 'pudding', 'pillow']);
  const defaults = Object.freeze({
    sound: true, purr: true, volume: 28, autoVoice: true, quietNight: true,
    music: true, musicVolume: 14, score: 'auto', chimes: true, replies: true,
    systemEvents: true, tilt: true,
    scenery: true, visitors: true, snap: true,
    remindStand: true, remindWater: true, remindCare: true
  });

  function preferences(current, patch) {
    const next = { ...defaults };
    // Respect an existing installation's explicit choice to be silent.
    if (current?.music === undefined && (current?.sound === false || current?.volume === 0))
      next.music = false;
    for (const source of [current, patch]) {
      if (!source || typeof source !== 'object') continue;
      for (const k of Object.keys(defaults)) {
        const value = source[k];
        if (k === 'volume' || k === 'musicVolume') {
          if (Number.isFinite(value)) next[k] = Math.min(100, Math.max(0, Math.round(value)));
        } else if (k === 'score') {
          if (scores.includes(value)) next.score = value;
        } else if (typeof value === 'boolean') next[k] = value;
      }
    }
    return next;
  }

  function night(prefs, time = Date.now()) {
    const hours = new Date(time).getHours();
    return !!prefs.quietNight && (hours >= 22 || hours < 8);
  }

  return { capabilities, preferences, defaults, scores, night };
});
