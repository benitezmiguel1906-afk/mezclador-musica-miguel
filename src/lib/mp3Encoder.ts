import * as FileSystem from 'expo-file-system/legacy';
import { Mp3Encoder } from 'lamejs';

/**
 * Codifica PCM float [-1,1] a MP3 en el teléfono.
 * lamejs trabaja en JS: sirve para mezclas cortas/medias. Para mezclas muy
 * largas conviene migrar a un módulo nativo (lame en Kotlin); la interfaz
 * de esta función es la que se reemplaza, no el resto de la app.
 */
export async function encodePcmToMp3File(args: {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  kbps: number;
  outputUri: string;
  onProgress?: (frac: number) => void;
}): Promise<string> {
  const { left, right, sampleRate, kbps, outputUri, onProgress } = args;
  const encoder = new Mp3Encoder(2, sampleRate, kbps);
  const CHUNK = 1152 * 64;
  const parts: Uint8Array[] = [];
  const toInt16 = (f: Float32Array, from: number, to: number) => {
    const out = new Int16Array(to - from);
    for (let i = from; i < to; i++) {
      const v = Math.max(-1, Math.min(1, f[i] || 0));
      out[i - from] = Math.round(v < 0 ? v * 0x8000 : v * 0x7fff);
    }
    return out;
  };
  for (let pos = 0; pos < left.length; pos += CHUNK) {
    const end = Math.min(left.length, pos + CHUNK);
    parts.push(encoder.encodeBuffer(toInt16(left, pos, end), toInt16(right, pos, end)));
    if (onProgress) onProgress(end / left.length);
    // Cede el hilo para no congelar la UI en mezclas largas.
    await new Promise((r) => setTimeout(r, 0));
  }
  parts.push(encoder.flush());
  const total = parts.reduce((n, p) => n + p.length, 0);
  const all = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { all.set(p, off); off += p.length; }
  const file = new FileSystem.File(outputUri);
  await file.write(all);
  return outputUri;
}
