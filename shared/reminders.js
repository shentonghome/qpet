(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QPetReminders = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const minute = 60000;
  // This clock belongs to the owner, not a pet. Switching pets, putting one
  // to sleep or feeding it must not restart the owner's break clock.
  class BreakClock {
    constructor() { this.reset(); }
    reset() {
      this.last = 0;
      this.sitting = 0;
      this.drinking = 0;
      this.lastMessage = 0;
    }
    tick(now, active, prefs) {
      const dt = now - this.last;
      this.last = now;
      // Ignore suspension, system clock changes and unattended sessions.
      if (!active || dt <= 0 || dt > 90 * 1000) {
        this.sitting = 0;
        return null;
      }
      this.sitting = prefs.remindStand ? this.sitting + dt : 0;
      this.drinking = prefs.remindWater ? this.drinking + dt : 0;
      if (now - this.lastMessage < 10 * minute) return null;
      const stand = this.sitting >= 30 * minute;
      const water = this.drinking >= 60 * minute;
      if (!stand && !water) return null;
      this.lastMessage = now;
      if (stand) this.sitting = -30 * minute;
      if (water) this.drinking = 0;
      return {
        type: 'break', stand, water,
        text: stand && water ? '起来走走，顺便喝口水吧' : stand ? '站起来伸个懒腰吧' : '休息一下，喝口水吧'
      };
    }
  }
  return { BreakClock };
});
