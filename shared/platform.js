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

  const defaults = Object.freeze({
    sound: true, purr: true, volume: 28, autoVoice: true, quietNight: true,
    scenery: true, visitors: true, snap: true,
    remindStand: true, remindWater: true, remindCare: true
  });

  function preferences(current, patch) {
    const next = { ...defaults };
    for (const source of [current, patch]) {
      if (!source || typeof source !== 'object') continue;
      for (const k of Object.keys(defaults)) {
        const value = source[k];
        if (k === 'volume') {
          if (Number.isFinite(value)) next.volume = Math.min(100, Math.max(0, Math.round(value)));
        } else if (typeof value === 'boolean') next[k] = value;
      }
    }
    return next;
  }

  function night(prefs, time = Date.now()) {
    const hours = new Date(time).getHours();
    return !!prefs.quietNight && (hours >= 22 || hours < 8);
  }

  return { capabilities, preferences, defaults, night };
});
