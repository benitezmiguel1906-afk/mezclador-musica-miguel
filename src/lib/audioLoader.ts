import { AudioContext, decodeAudioData } from 'react-native-audio-api';
import * as FileSystem from 'expo-file-system/legacy';
import type { LoadedAudio } from './mixEngine';

/**
 * Carga un archivo de audio (file:// o content://) y lo decodifica a PCM.
 * react-native-audio-api se importa de forma perezosa: si el módulo nativo
 * no está en el build, la app sigue andando y la exportación avisa.
 */
let cachedCtx: AudioContext | null = null;

async function getCtx(): Promise<AudioContext> {
  if (!cachedCtx) cachedCtx = new AudioContext();
  return cachedCtx;
}

export async function loadAudioForMix(uri: string): Promise<LoadedAudio> {
  const ctx = await getCtx();
  const file = new FileSystem.File(uri);
  const bytes = await file.bytes();
  const buffer = await decodeAudioData(ctx, bytes.buffer as ArrayBuffer);
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  return {
    left: new Float32Array(left),
    right: new Float32Array(right),
    info: {
      durationSec: buffer.duration,
      sampleRate: buffer.sampleRate,
      channels: buffer.numberOfChannels,
    },
  };
}
