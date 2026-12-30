// A visual hello, not a care action. No stat changes, AI requests or saved
// commands. The normal action player supplies breed-specific motion and audio.
const minute = 60000;
const awayKey = 'qpet.nest.leftAt';
const calm = new Set(['idle', 'sit', 'company', 'loaf', 'loaf_paws', 'lie', 'chin_rest', 'sunbathe']);

function available(state, core, now) {
  return !state.arrival && !state.sleeping && !state.doze && !(state.waking?.end > now) &&
    !state.preferences?.quiet && !core.mind.senses(state, now).quiet &&
    !(state.pendingOffer?.until > now) && !(state.waitingPlay > now);
}

export function nestHello(state, core, now, away, night) {
  if (!available(state, core, now)) return null;
  const { breed, personality } = state.pet;
  const dog = core.getBreed(breed).species === 'dog';
  const { mood, energy, fullness, hydration } = state.stats;
  const hour = new Date(now).getHours();
  const soft = night || hour < 6 || hour >= 23 || state.sick || state.shyUntil > now ||
    energy < 35 || mood < 40 || Math.min(fullness, hydration) < 20;
  // triggerNotice alone plays the ear turn, eye contact and slow blink.
  if (soft) return { lookOnly: true };
  const life = core.lifeSummary(state, now);
  const morning = hour < 11 && life.habits.morning?.familiar;
  const close = life.familiarity >= .5 || life.level >= 4;
  const missed = away >= 90 * minute;
  const reserved = personality === 'tsundere' || personality === 'lazy';
  const playful = personality === 'mischievous' || personality === 'goofy';
  const touch = life.habits.chin?.familiar || life.habits.bedtime?.familiar;
  const hello = [7, 30, 100, 365].includes(life.days)
    ? '今天是我们认识的第 ' + life.days + ' 天啦！'
    : morning ? '早安，老规矩！'
    : missed && (close || life.bond >= 12) ? '你回来啦，给你留了个位置。'
    : reserved && !close ? '唔……你回来啦。'
    : dog ? '汪！主人好呀～' : '喵～主人好呀！';

  let action;
  if (touch || (close && missed && (!dog || personality === 'clingy'))) action = 'nuzzle';
  else if (reserved && !close) action = 'slow_blink';
  else if (dog && (missed || !playful)) action = 'welcome_wag';
  else if (playful || life.habits.play?.familiar) action = 'head_tilt';
  else if (personality === 'clingy' || close) action = 'nose_touch';
  else action = 'look_up';
  const allowed = core.getBreedPlanActions(breed);
  const actionId = [action, 'slow_blink'].find(id => allowed.includes(id) && core.planAllowed(state, id, now));
  return { hello, actionId };
}

// Installed once after the splash fades. Keep only the departure timestamp on
// this device: foregrounding itself can reset the session's owner activity.
export function setupNestGreeting({ api, ui, core, newlyAdopted, play, bubble, quiet, busy }) {
  let timer, leftAt = 0, first = !newlyAdopted;
  try { if (first) leftAt = Number(localStorage.getItem(awayKey)) || 0; } catch {}
  const foreground = () => {
    const { config } = ui.snapshot();
    return !document.hidden && !config.paused && !config.floating && !config.docked;
  };
  function cancel() {
    clearTimeout(timer);
  }
  function ready() {
    const { state, actor, config } = ui.snapshot();
    return actor && foreground() && !config.littleWorld && ui.stage() && ui.free() &&
      !busy() && !actor.moment && !actor.mods?.sleeping && calm.has(actor.action) &&
      available(state, core, Date.now());
  }
  function schedule(now) {
    const away = leftAt > 0 && leftAt <= now ? now - leftAt : 0;
    leftAt = 0;
    try { localStorage.removeItem(awayKey); } catch {}
    if (!first && away < 5 * minute) return;
    first = false;
    timer = setTimeout(() => {
      if (!ready()) return;
      const { actor, state } = ui.snapshot();
      const { start, action } = actor;
      const breed = state.pet.breed;
      actor.triggerNotice(.06, .12);
      // Give the eye and ear response a beat before leaning in. Never
      // interrupt a new activity or pull a resting pet out of its pose.
      timer = setTimeout(() => {
        const current = ui.snapshot();
        if (current.actor !== actor || current.state.pet.breed !== breed || actor.start !== start ||
            actor.action !== action || !ready()) return;
        const plan = nestHello(current.state, core, Date.now(), away, quiet());
        if (!plan || plan.lookOnly) return;
        if (plan.actionId && (action === 'idle' || action === 'sit' && !actor.hold)) {
          const { dur, name } = core.ACTIONS[plan.actionId];
          play({ actionId: plan.actionId, source: 'system', dur, label: name });
        }
        const language = current.config.experience?.language;
        const separator = language === 'zh-CN' || language === 'ja-JP' ? '：' : ' · ';
        bubble(current.state.pet.name + separator + window.QPetLocale.translate(plan.hello, language), 3400, true);
      }, 640);
    }, 210);
  }
  let active = foreground();
  function change() {
    const visible = foreground();
    if (active === visible) return;
    active = visible;
    cancel();
    const now = Date.now();
    if (active) schedule(now);
    else {
      leftAt = now;
      try { localStorage.setItem(awayKey, String(now)); } catch {}
    }
  }
  if (active) schedule(Date.now());
  document.addEventListener('visibilitychange', change);
  document.addEventListener('pointerdown', cancel, true);
  const offConfig = api.onConfig(change);
  const offReset = api.onReset(cancel);
  return () => {
    cancel();
    offConfig?.();
    offReset?.();
    document.removeEventListener('visibilitychange', change);
    document.removeEventListener('pointerdown', cancel, true);
  };
}
