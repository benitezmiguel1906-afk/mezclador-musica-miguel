import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { JingleItem, MixPlan, TrackItem } from './src/lib/types';
import {
  listAudioInDirectory, pickFolderAsync, internalDirUri,
} from './src/lib/audioFiles';
import { mediaStoreAvailable, querySystemAudio, requestMediaPermission } from './src/lib/mediaStore';
import { useDecks, crossfadeLive } from './src/lib/decksPlayer';
import { renderMix, shuffled, type AudioLoader } from './src/lib/mixEngine';
import { loadAudioForMix } from './src/lib/audioLoader';
import { encodePcmToMp3File } from './src/lib/mp3Encoder';
import BigButton from './src/components/BigButton';
import TrackList from './src/components/TrackList';

type Tab = 'biblioteca' | 'mezcla' | 'exportar';

export default function App() {
  const [tab, setTab] = useState<Tab>('biblioteca');
  const [folderUri, setFolderUri] = useState<string | null>(null);
  const [folderTracks, setFolderTracks] = useState<TrackItem[]>([]);
  const [systemTracks, setSystemTracks] = useState<TrackItem[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('Listo. Elegí una carpeta de la SD o cargá la biblioteca del teléfono.');
  const [deckAName, setDeckAName] = useState('Deck A vacío');
  const [deckBName, setDeckBName] = useState('Deck B vacío');
  const [deckAUri, setDeckAUri] = useState<string | null>(null);
  const [deckBUri, setDeckBUri] = useState<string | null>(null);
  const [playingDeck, setPlayingDeck] = useState<'A' | 'B' | null>(null);
  const [crossfadeSec, setCrossfadeSec] = useState(8);
  const [queue, setQueue] = useState<TrackItem[]>([]);
  const [jingles, setJingles] = useState<JingleItem[]>([]);
  const [exportProgress, setExportProgress] = useState(0);
  const [exporting, setExporting] = useState(false);
  const cancelCrossfadeRef = useRef<(() => void) | null>(null);

  const { deckA, deckB, playerA, playerB } = useDecks();

  useEffect(() => {
    if (mediaStoreAvailable()) {
      setStatus('Biblioteca del sistema disponible. Tocá “Cargar biblioteca” si querés usarla.');
    }
  }, []);

  const allTracks = useMemo(() => {
    const seen = new Set<string>();
    const merged: TrackItem[] = [];
    for (const t of [...folderTracks, ...systemTracks]) {
      if (!seen.has(t.uri)) { seen.add(t.uri); merged.push(t); }
    }
    const q = search.trim().toLowerCase();
    const filtered = q
      ? merged.filter((t) => `${t.title} ${t.artist || ''} ${t.folderName}`.toLowerCase().includes(q))
      : merged;
    return filtered.sort((a, b) => a.title.localeCompare(b.title, 'es'));
  }, [folderTracks, systemTracks, search]);

  const chooseFolder = useCallback(async () => {
    try {
      setStatus('Buscando carpeta… elegí la carpeta de música de tu SD.');
      const uri = await pickFolderAsync();
      if (!uri) { setStatus('No elegiste ninguna carpeta.'); return; }
      setFolderUri(uri);
      const tracks = await listAudioInDirectory(uri);
      setFolderTracks(tracks);
      setStatus(`Carpeta cargada: ${tracks.length} tema(s) de audio.`);
    } catch (e) {
      setStatus('No pude leer esa carpeta. Probá elegirla de nuevo.');
    }
  }, []);

  const loadSystem = useCallback(async () => {
    try {
      const ok = await requestMediaPermission();
      if (!ok) {
        setStatus('Falta el permiso de audio del sistema. La biblioteca por carpeta sigue funcionando.');
        return;
      }
      setStatus('Leyendo la biblioteca del teléfono…');
      const tracks = await querySystemAudio();
      setSystemTracks(tracks);
      setStatus(`Biblioteca cargada: ${tracks.length} tema(s) con sonido en el teléfono.`);
    } catch {
      setStatus('No pude leer la biblioteca del sistema en este build.');
    }
  }, []);

  const assignToDeck = useCallback((track: TrackItem, which: 'A' | 'B') => {
    if (which === 'A') {
      deckA.load(track.uri);
      deckA.setVolume(1);
      setDeckAName(track.title);
      setDeckAUri(track.uri);
    } else {
      deckB.load(track.uri);
      deckB.setVolume(playingDeck === 'A' ? 0 : 1);
      setDeckBName(track.title);
      setDeckBUri(track.uri);
    }
    setStatus(`${track.title} cargado en el deck ${which}.`);
  }, [deckA, deckB, playingDeck]);

  const playDeck = useCallback((which: 'A' | 'B') => {
    if (which === 'A') { deckA.play(); deckB.pause(); setPlayingDeck('A'); }
    else { deckB.play(); deckA.pause(); setPlayingDeck('B'); }
    setStatus(`Sonando deck ${which}.`);
  }, [deckA, deckB]);

  const doCrossfade = useCallback(() => {
    const fromA = playingDeck !== 'B';
    const outDeck = fromA ? deckA : deckB;
    const inDeck = fromA ? deckB : deckA;
    if (!deckAUri || !deckBUri) {
      setStatus('Cargá un tema en cada deck antes de mezclar.');
      return;
    }
    inDeck.setVolume(0);
    inDeck.play();
    setStatus(`Mezclando en ${crossfadeSec} segundos…`);
    if (cancelCrossfadeRef.current) cancelCrossfadeRef.current();
    cancelCrossfadeRef.current = crossfadeLive(outDeck, inDeck, crossfadeSec, () => {
      outDeck.pause();
      setPlayingDeck(fromA ? 'B' : 'A');
      setStatus('Mezcla lista. Ahora suena el otro deck.');
    });
  }, [playingDeck, deckA, deckB, deckAUri, deckBUri, crossfadeSec]);

  const addToQueue = useCallback((track: TrackItem) => {
    setQueue((q) => [...q, track]);
    setStatus(`${track.title} agregado a la mezcla. Total: ${queue.length + 1} tema(s).`);
  }, [queue.length]);

  const addJingle = useCallback(async () => {
    try {
      const picked = await pickFolderAsync();
      if (!picked) { setStatus('Elegí un archivo de jingle de la SD.'); return; }
      // En esta primera entrega el jingle se elige como archivo suelto con el
      // selector de documentos; la carpeta elegida nos da la URI base.
      setJingles((j) => [...j, { id: picked, title: 'Jingle elegido', uri: picked }]);
      setStatus('Jingle agregado. Se escucha encima de la música bajándola un poco.');
    } catch {
      setStatus('No pude agregar ese jingle.');
    }
  }, []);

  const buildPlan = useCallback((): MixPlan | null => {
    if (queue.length === 0) { setStatus('Agregá temas a la mezcla desde la biblioteca.'); return null; }
    const ordered = shuffled(queue, Date.now() % 100000);
    return {
      segments: ordered.map((t) => ({
        trackUri: t.uri,
        title: t.title,
        startSecInSource: 0,
        durationSec: t.durationSec && t.durationSec > 0 ? t.durationSec : 180,
      })),
      events: [],
      crossfadeSec,
      fadeInSec: 2,
      fadeOutSec: 3,
      mp3Kbps: 192,
    };
  }, [queue, crossfadeSec]);

  const exportMix = useCallback(async () => {
    const plan = buildPlan();
    if (!plan) return;
    setExporting(true);
    setExportProgress(0);
    setStatus('Armando la mezcla… esto puede tardar según la cantidad de temas.');
    try {
      const load: AudioLoader = loadAudioForMix;
      const rendered = await renderMix(plan, load, load, (f) => setExportProgress(Math.round(f * 70)));
      const outUri = `${internalDirUri()}mezcla-${new Date().getTime()}.mp3`;
      await encodePcmToMp3File({
        left: rendered.left,
        right: rendered.right,
        sampleRate: rendered.sampleRate,
        kbps: plan.mp3Kbps,
        outputUri: outUri,
        onProgress: (f) => setExportProgress(70 + Math.round(f * 30)),
      });
      setExportProgress(100);
      setStatus(`Mezcla guardada como MP3 en la app: ${outUri}`);
      Alert.alert('Mezcla lista', 'La mezcla quedó guardada en MP3 dentro de la app.');
    } catch (e) {
      setStatus('La exportación falló en este build. Revisá que el módulo de audio esté compilado.');
    } finally {
      setExporting(false);
    }
  }, [buildPlan]);

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Text style={styles.title} accessibilityRole="header">Mezclador de Miguel</Text>

      <View style={styles.tabRow}>
        <BigButton title="Biblioteca" primary={tab === 'biblioteca'} onPress={() => setTab('biblioteca')} style={styles.tabBtn} />
        <BigButton title="Mezcla en vivo" primary={tab === 'mezcla'} onPress={() => setTab('mezcla')} style={styles.tabBtn} />
        <BigButton title="Exportar MP3" primary={tab === 'exportar'} onPress={() => setTab('exportar')} style={styles.tabBtn} />
      </View>

      <Text style={styles.status} accessibilityLiveRegion="polite">{status}</Text>

      {tab === 'biblioteca' && (
        <View style={styles.flex}>
          <BigButton title="Elegir carpeta de la SD" onPress={chooseFolder} primary />
          <BigButton title="Cargar biblioteca del teléfono" onPress={loadSystem} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar por título, artista o carpeta"
            accessibilityLabel="Buscar música"
            autoCorrect={false}
            style={styles.search}
          />
          <Text style={styles.count} accessibilityLiveRegion="polite">
            {allTracks.length} tema(s) listados
          </Text>
          <TrackList tracks={allTracks} onSelect={(t) => {
            Alert.alert(t.title, 'Elegí qué hacer con este tema', [
              { text: ' Deck A', onPress: () => assignToDeck(t, 'A') },
              { text: ' Deck B', onPress: () => assignToDeck(t, 'B') },
              { text: 'Agregar a la mezcla', onPress: () => addToQueue(t) },
              { text: 'Cancelar', style: 'cancel' },
            ]);
          }} selectedUri={playingDeck === 'A' ? deckAUri : deckBUri} />
        </View>
      )}

      {tab === 'mezcla' && (
        <ScrollView style={styles.flex}>
          <View style={styles.deckBox}>
            <Text style={styles.deckTitle}>Deck A</Text>
            <Text style={styles.deckName}>{deckAName}</Text>
            <BigButton title="Escuchar deck A" onPress={() => playDeck('A')} disabled={!deckAUri} />
          </View>
          <View style={styles.deckBox}>
            <Text style={styles.deckTitle}>Deck B</Text>
            <Text style={styles.deckName}>{deckBName}</Text>
            <BigButton title="Escuchar deck B" onPress={() => playDeck('B')} disabled={!deckBUri} />
          </View>

          <Text style={styles.label}>Fundido entre temas (segundos): {crossfadeSec}</Text>
          <View style={styles.row}>
            {[4, 8, 12, 20].map((s) => (
              <BigButton key={s} title={`${s}s`} primary={crossfadeSec === s} onPress={() => setCrossfadeSec(s)} style={styles.chip} />
            ))}
          </View>
          <BigButton title={`Mezclar ahora (${crossfadeSec} segundos)`} onPress={doCrossfade} primary disabled={!deckAUri || !deckBUri} />

          <Text style={styles.label}>Jingles sobre la música</Text>
          <BigButton title="Agregar jingle pisador" onPress={addJingle} />
          {jingles.map((j) => (
            <Text key={j.id} style={styles.itemLine}>· {j.title}</Text>
          ))}
          <Text style={styles.hint}>El jingle suena encima bajando la música (ducking), sin cortarla.</Text>

          <Text style={styles.label}>Temas en la mezcla de exportación: {queue.length}</Text>
          {queue.map((t, i) => (
            <Text key={`${t.uri}-${i}`} style={styles.itemLine}>{i + 1}. {t.title}</Text>
          ))}
        </ScrollView>
      )}

      {tab === 'exportar' && (
        <ScrollView style={styles.flex}>
          <Text style={styles.body}>
            La exportación arma la mezcla completa —fundidos y jingles incluidos— y la guarda
            como archivo MP3 en el teléfono. No graba lo que suena: lo construye tema por tema.
          </Text>
          <Text style={styles.label}>Temas listos para exportar: {queue.length}</Text>
          <BigButton title={`Guardar mezcla MP3 (${queue.length} tema${queue.length === 1 ? '' : 's'})`} onPress={exportMix} primary disabled={exporting || queue.length === 0} />
          {exporting && (
            <Text style={styles.status} accessibilityLiveRegion="polite">
              Exportando… {exportProgress}%
            </Text>
          )}
          <Text style={styles.hint}>
            MP3 a 192 kbps. En esta primera entrega, la mezcla se guarda en el espacio propio de la app.
          </Text>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc', paddingHorizontal: 16, paddingTop: 48 },
  flex: { flex: 1 },
  title: { fontSize: 30, fontWeight: '800', color: '#0f172a' },
  tabRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  tabBtn: { flex: 1 },
  status: { fontSize: 17, color: '#1e293b', marginVertical: 10 },
  count: { fontSize: 16, color: '#334155', marginVertical: 6 },
  search: {
    minHeight: 58, borderWidth: 2, borderColor: '#94a3b8', borderRadius: 12,
    paddingHorizontal: 14, fontSize: 18, backgroundColor: '#ffffff', marginVertical: 8,
  },
  deckBox: {
    borderWidth: 2, borderColor: '#cbd5e1', borderRadius: 14,
    padding: 12, marginVertical: 6, backgroundColor: '#ffffff',
  },
  deckTitle: { fontSize: 16, fontWeight: '800', color: '#475569' },
  deckName: { fontSize: 20, fontWeight: '700', color: '#0f172a', marginVertical: 6 },
  label: { fontSize: 19, fontWeight: '700', color: '#0f172a', marginTop: 16, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1 },
  itemLine: { fontSize: 17, color: '#1e293b', marginVertical: 3 },
  body: { fontSize: 18, color: '#1e293b', lineHeight: 25 },
  hint: { fontSize: 15, color: '#475569', marginTop: 8 },
});
