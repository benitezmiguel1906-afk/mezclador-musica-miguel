export interface TrackItem {
  id: string;
  title: string;
  artist?: string;
  uri: string; // content:// de SAF/MediaStore o file://
  folderName: string;
  durationSec?: number;
  sizeBytes?: number;
}

export interface JingleItem {
  id: string;
  title: string;
  uri: string;
}

export interface MixSegment {
  trackUri: string;
  title: string;
  startSecInSource: number;
  durationSec: number;
}

export interface MixEvent {
  kind: 'jingle';
  atSec: number;
  jingleId: string;
  title: string;
  duckDb: number; // cuántos dB baja la música (positivo = baja)
}

export interface MixPlan {
  segments: MixSegment[];
  events: MixEvent[];
  crossfadeSec: number;
  fadeInSec: number;
  fadeOutSec: number;
  mp3Kbps: number;
}

export interface AudioFileInfo {
  durationSec: number;
  sampleRate: number;
  channels: number;
}
