'use strict';

// The OS idle counter also resets on clicks, wheel and notifications from some
// pointing devices. It is only a gate for probing the insertion caret.
function typingDetectStep(prev, sample) {
  const p = prev || {};
  const { cursor, caret, now } = sample;
  const blocked = sample.ownInput || sample.locked || sample.sleeping || !cursor;
  if (blocked) {
    return {
      active: false,
      streak: 0,
      lastKeyboardAt: 0,
      hasCursor: false,
      cooldownUntil: p.active && !sample.ownInput ? now + 15000 : p.cooldownUntil || 0
    };
  }

  const parked = p.hasCursor && Math.hypot(cursor.x - p.lastX, cursor.y - p.lastY) < 4;
  const lastMovedAt = parked ? p.lastMovedAt : now;
  const fresh =
    sample.idleSec === 0 &&
    parked &&
    now - lastMovedAt >= 600 &&
    caret &&
    Number.isFinite(caret.x) &&
    Number.isFinite(caret.y);
  const prior = p.caret;
  const dx = fresh && prior ? caret.x - prior.x : 0;
  const dy = fresh && prior ? caret.y - prior.y : 0;
  // Ignore scrolling, window changes, a single click to reposition, and the
  // same cached probe response being read repeatedly. No keyboard hooks.
  let streak = p.streak || 0;
  let lastKeyboardAt = p.lastKeyboardAt || 0;
  if (!fresh || now - lastKeyboardAt > 1100 || Math.abs(dy) > 2 || Math.abs(dx) > 96) streak = 0;
  if (fresh && prior && Math.abs(dy) <= 2 && Math.abs(dx) >= 2 && Math.abs(dx) <= 96) {
    if (Math.sign(dx) !== p.direction) streak = 0;
    streak = Math.min(3, streak + 1);
    lastKeyboardAt = now;
  }

  let cooldownUntil = p.cooldownUntil || 0;
  let active = !!p.active,
    activatedAt = p.activatedAt || 0;
  if (!active && now >= cooldownUntil && streak >= 3) {
    active = true;
    activatedAt = now;
  } else if (active && now - activatedAt >= 6000 && now - lastKeyboardAt >= 4500) {
    active = false;
    cooldownUntil = now + 15000;
    activatedAt = 0;
    streak = 0;
  }
  return {
    active,
    streak,
    activatedAt,
    lastKeyboardAt,
    cooldownUntil,
    lastMovedAt,
    hasCursor: true,
    lastX: parked ? p.lastX : cursor.x,
    lastY: parked ? p.lastY : cursor.y,
    caret: fresh ? caret : null,
    direction: dx ? Math.sign(dx) : p.direction
  };
}

// Only the detected rhythm is used. Never inspect a key code or text.
function createImitation(random=Math.random){
  let considered,until=0;
  return (signal,now,busy,personality)=>{
    if(!signal?.active || now-signal.activatedAt<1740 || signal.activatedAt===considered)return false;
    if(now-signal.lastKeyboardAt>1460 || now<until)return false;
    considered=signal.activatedAt;
    if(busy)return false;
    const chance=({mischievous:.43,clingy:.32,lively:.34,lazy:.14})[personality]||.22;
    if(random()>=chance)return false;
    until=now+167000+random()*132000;
    return true;
  };
}
module.exports = { typingDetectStep, createImitation };
