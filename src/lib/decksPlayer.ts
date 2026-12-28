import { useAudioPlayer, type AudioPlayer } from 'expo-audio';

/**
 * Dos reproductores simultáneos (deck A y deck B) para la mezcla en vivo.
 * El crossfade en vivo mueve `volume` de cada deck con un temporizador;
 * la exportación usa el motor offline (mixEngine), no esta ruta.
 */
export interface Deck {
  player: AudioPlayer;
  uri: string | null;
  load: (uri: string) => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  seekTo: (sec: number) => void;
  setVolume: (v: number) => void;
  setPlaying: (playing: boolean) => void;
}

function wrapDeck(player: AudioPlayer, setUri: (u: string | null) => void): Deck {
  return {
    player,
    uri: null,
    load: (uri) => { setUri(uri); player.replace({ uri }); },
    play: () => player.play(),
    pause: () => player.pause(),
    stop: () => { player.pause(); try { player.seekTo(0); } catch { /* noop */ } },
    seekTo: (sec) => { try { player.seekTo(sec); } catch { /* noop */ } },
    setVolume: (v) => { try { player.volume = Math.max(0, Math.min(1, v)); } catch { /* noop */ } },
    setPlaying: (playing) => { if (playing) player.play(); else player.pause(); },
  };
}

export function useDecks() {
  const playerA = useAudioPlayer();
  const playerB = useAudioPlayer();
  const deckA = wrapDeck(playerA, () => undefined);
  const deckB = wrapDeck(playerB, () => undefined);
  return { deckA, deckB, playerA, playerB };
}

/** Crossfade en vivo: baja A y sube B en `seconds`, con curva igual potencia. */
export function crossfadeLive(
  outDeck: { setVolume: (v: number) => void },
  inDeck: { setVolume: (v: number) => void },
  seconds: number,
  onDone?: () => void,
): () => void {
  const start = Date.now();
  const tick = setInterval(() => {
    const p = Math.min(1, (Date.now() - start) / (seconds * 1000));
    outDeck.setVolume(Math.cos((p * Math.PI) / 2));
    inDeck.setVolume(Math.sin((p * Math.PI) / 2));
    if (p >= 1) {
      clearInterval(tick);
      outDeck.setVolume(0);
      inDeck.setVolume(1);
      if (onDone) onDone();
    }
  }, 50);
  return () => clearInterval(tick);
}
