import type { MixPlan, AudioFileInfo } from './types';

/**
 * Motor de mezcla offline (puro, sin UI).
 * Construye la línea de tiempo: segmentos encadenados con crossfade,
 * fade de entrada/salida global y jingles con ducking. Devuelve canales
 * PCM float listos para codificar a MP3.
 *
 * Nota de alcance v1: los temas se leen con react-native-audio-api cuando
 * está instalado el módulo nativo; los loaders de archivo se inyectan para
 * poder probar el motor con datos sintéticos (ver __tests__/mixEngine.test).
 */
export interface LoadedAudio {
  left: Float32Array;
  right: Float32Array;
  info: AudioFileInfo;
}

export type AudioLoader = (uri: string) => Promise<LoadedAudio>;

export function shuffled<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed || 1;
  const rand = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function dbToGain(db: number): number { return Math.pow(10, -db / 20); }

export async function renderMix(
  plan: MixPlan,
  loadAudio: AudioLoader,
  loadJingle: AudioLoader,
  onProgress?: (frac: number) => void,
): Promise<{ left: Float32Array; right: Float32Array; sampleRate: number; durationSec: number }> {
  if (plan.segments.length === 0) throw new Error('La mezcla no tiene temas.');

  // 1) Cargar temas y armar la línea de tiempo con solapes de crossfade.
  const loaded: LoadedAudio[] = [];
  for (let i = 0; i < plan.segments.length; i++) {
    loaded.push(await loadAudio(plan.segments[i].trackUri));
    if (onProgress) onProgress(((i + 1) / plan.segments.length) * 0.4);
  }
  const sampleRate = loaded[0].info.sampleRate;
  const xf = plan.crossfadeSec;
  const starts: number[] = [];
  let cursor = 0;
  for (let i = 0; i < plan.segments.length; i++) {
    starts.push(cursor);
    const segDur = plan.segments[i].durationSec;
    cursor += Math.max(0, segDur - (i < plan.segments.length - 1 ? xf : 0));
  }
  const totalSec = cursor;
  const totalSamples = Math.ceil(totalSec * sampleRate);
  const mixL = new Float32Array(totalSamples);
  const mixR = new Float32Array(totalSamples);

  const fadeGain = (t: number) => {
    let g = 1;
    if (plan.fadeInSec > 0 && t < plan.fadeInSec) g = Math.min(g, t / plan.fadeInSec);
    const tail = totalSec - t;
    if (plan.fadeOutSec > 0 && tail < plan.fadeOutSec) g = Math.min(g, Math.max(0, tail / plan.fadeOutSec));
    return g;
  };

  // 2) Sumar temas con crossfade (igual potencia: cos/sin).
  for (let i = 0; i < loaded.length; i++) {
    const seg = plan.segments[i];
    const audio = loaded[i];
    const startSample = Math.round((starts[i] + seg.startSecInSource) * sampleRate);
    const dst0 = Math.round(starts[i] * sampleRate);
    const len = Math.min(audio.left.length, Math.round(seg.durationSec * sampleRate));
    for (let n = 0; n < len; n++) {
      const out = dst0 + n;
      if (out < 0 || out >= totalSamples) continue;
      const src = startSample + n;
      if (src < 0 || src >= audio.left.length) continue;
      let g = 1;
      const tInSeg = n / sampleRate;
      // Entrada: fundido desde el tema anterior.
      if (i > 0 && tInSeg < xf) {
        const p = xf > 0 ? tInSeg / xf : 1;
        g = Math.sin((p * Math.PI) / 2);
      }
      // Salida: fundido hacia el tema siguiente (igual potencia: cos).
      if (i < loaded.length - 1 && seg.durationSec - tInSeg < xf) {
        const remain = Math.max(0, seg.durationSec - tInSeg);
        const p = xf > 0 ? Math.min(1, Math.max(0, remain / xf)) : 0;
        g = Math.min(g, Math.cos(((1 - p) * Math.PI) / 2));
      }
      const tGlobal = out / sampleRate;
      const gg = g * fadeGain(tGlobal);
      mixL[out] += (audio.left[src] || 0) * gg;
      mixR[out] += (audio.right[src] || 0) * gg;
    }
    if (onProgress) onProgress(0.4 + ((i + 1) / loaded.length) * 0.3);
  }

  // 3) Jingles encima, con ducking sobre la mezcla.
  for (let e = 0; e < plan.events.length; e++) {
    const ev = plan.events[e];
    const jingle = await loadJingle(ev.jingleId);
    const at = Math.round(ev.atSec * sampleRate);
    const duckGain = dbToGain(ev.duckDb);
    const jLen = Math.min(jingle.left.length, jingle.right.length);
    const duckLen = jLen + Math.round(sampleRate * 0.3);
    for (let n = 0; n < duckLen; n++) {
      const out = at + n;
      if (out < 0 || out >= totalSamples) continue;
      const ramp = Math.min(1, Math.min(n, duckLen - n) / (sampleRate * 0.08 || 1));
      const g = 1 - (1 - duckGain) * ramp;
      mixL[out] *= g;
      mixR[out] *= g;
    }
    for (let n = 0; n < jLen; n++) {
      const out = at + n;
      if (out < 0 || out >= totalSamples) continue;
      mixL[out] += jingle.left[n] || 0;
      mixR[out] += jingle.right[n] || 0;
    }
    if (onProgress) onProgress(0.7 + ((e + 1) / Math.max(1, plan.events.length)) * 0.2);
  }

  // 4) Normalizar suave: techo a 0,89.
  let peak = 0;
  for (let i = 0; i < totalSamples; i++) {
    peak = Math.max(peak, Math.abs(mixL[i]), Math.abs(mixR[i]));
  }
  const norm = peak > 0.89 ? 0.89 / peak : 1;
  if (norm < 1) {
    for (let i = 0; i < totalSamples; i++) { mixL[i] *= norm; mixR[i] *= norm; }
  }
  if (onProgress) onProgress(1);
  return { left: mixL, right: mixR, sampleRate, durationSec: totalSec };
}
