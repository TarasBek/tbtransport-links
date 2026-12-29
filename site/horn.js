/* Two short notes of a van's horn, made on the spot; only ever after a tap. */
export const HORN_MS = 620;
const NOTES = [0, 0.24], LONG = [0.13, 0.26], TONES = [415, 523], LOUD = 0.07;
let audio = null;
export function horn() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { console.warn('no sound', e); return; }
  audio.resume();
  const out = audio.createGain(), dull = audio.createBiquadFilter();
  dull.type = 'lowpass'; dull.frequency.value = 1900; dull.connect(out); out.connect(audio.destination); out.gain.value = 0;
  NOTES.forEach((at, i) => {
    const a = audio.currentTime + at, z = a + LONG[i];
    out.gain.setValueAtTime(0, a); out.gain.linearRampToValueAtTime(LOUD, a + 0.015); out.gain.setValueAtTime(LOUD, z - 0.04); out.gain.linearRampToValueAtTime(0, z);
    for (const f of TONES) { const o = audio.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(dull); o.start(a); o.stop(z); }
  });
}
