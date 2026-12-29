// Measured integrated loudness (LUFS) of the bundled tracks. Correct the
// decoded source, so the volume slider and all fades still go to real zero.
const integrated = {
  "candle": -19.7,
  "clover": -20.1,
  "court": -19,
  "drift": -20.5,
  "ember": -20.2,
  "kite": -19.9,
  "lake": -18.9,
  "lantern": -20.7,
  "meadow": -18.9,
  "mist": -20.4,
  "moonmilk": -20.1,
  "pillow": -18.9,
  "pudding": -18.9,
  "rainbloom": -20,
  "ripple": -20.7,
  "sicily_morning": -21.0,
  "sicily_square": -20.9,
  "sicily_harbor": -21.0,
  "snowglass": -19.8,
  "socks": -19.6,
  "tea": -19.2,
  "theme_american": -20.6,
  "theme_bichon": -20.6,
  "theme_british": -20.6,
  "theme_calico": -20.6,
  "theme_collie": -20.5,
  "theme_devon": -20.5,
  "theme_golden": -20.6,
  "theme_husky": -20.5,
  "theme_orange": -20.5,
  "theme_ragdoll": -20.5,
  "theme_samoyed": -20.5,
  "theme_shiba": -20.6,
  "theme_siamese": -20.5,
  "theme_tuxedo": -20.6,
  "theme_yorkie": -20.6,
  "veranda": -18.8,
  "windpath": -19.5
};
export function scoreGain(id) {
  const db=Math.max(.5,Math.min(7.2,-14.4-(integrated[id]??-19.5)));
  return Math.pow(10,db/20);
}
export function effectsGain(volume) {
  // More headroom on the last third of the dial, keep low settings gentle.
  return volume*(1.25+1.05*Math.min(1,volume));
}
export function detailGain(clip) {
  return ({keytap:1.85,jingle:1.45,tinkle:1.6,bubble:1.18,chime:1.37,
    paw_soft:1.36,paw_dog:1.23,paw_wood:1.34,sisal:1.28,dog_yawn:.8,
    dreamcat:1.42,dreamdog:1.52,crunch:1.14})[clip]||1;
}

// Relative trims for outliers among the 91 recorded calls. The short barks
// otherwise sit 6–10 LU below the meows. Keep each mood's own dynamics.
const callTrims = {
  bright:.7, trill:.84, voice_purrup4:1.25, voice_ragdoll3:1.23,
  voice_husky1:1.82, voice_bigwoof1:1.92, voice_bigwoof2:1.78, woop:1.45,
  voice_samoyed1:1.26, voice_collie1:2.38, voice_shiba1:1.78, voice_bichon1:1.75,
  voice_golden3:1.32, voice_wiggle2:1.22, voice_wiggle3:1.38, voice_wiggle4:1.48,
  voice_husky4:1.5, voice_bigwoof3:1.48, voice_bigwoof4:1.43, voice_golden4:1.49,
  voice_samoyed4:1.48, voice_collie4:1.65, voice_shiba4:1.47,
  voice_bichon4:1.94, voice_yorkie4:1.5
};
export const callGain = clip => callTrims[clip] ?? 1;

// The compressor applies its own make-up gain. Preserve nearly 2 dB after it
// for inter-sample peaks, especially at 44.1 kHz with firewood + loud purring.
export function outputBus(ctx) {
  const mix=ctx.createDynamicsCompressor(), trim=ctx.createGain();
  mix.threshold.value=-7;
  mix.knee.value=5;
  mix.ratio.value=14;
  mix.attack.value=.001;
  mix.release.value=.19;
  trim.gain.value=.8;
  mix.connect(trim).connect(ctx.destination);
  return mix;
}

// The old default of 46 % is unity for both a pat and an extended purr.
export const purrGain = (prefs) => prefs.purr ? (prefs.purrVolume ?? 46)/46 : 0;

export function purrBus(ctx, master, prefs) {
  const level=ctx.createGain(), rumble=ctx.createBiquadFilter(), detail=ctx.createBiquadFilter();
  level.gain.value=purrGain(prefs);
  // Most of this recording is below 130 Hz. Keep the warmth on headphones
  // and let its existing overtones carry the rhythm on small speakers.
  rumble.type='highpass';
  rumble.frequency.value=47;
  rumble.Q.value=-3;
  detail.type='highshelf';
  detail.frequency.value=285;
  detail.gain.value=4.5;
  level.connect(rumble).connect(detail).connect(master);
  return level;
}
