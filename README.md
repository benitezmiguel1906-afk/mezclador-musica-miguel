# Mezclador de música de Miguel

App Android (Expo / React Native) para mezclar música en el teléfono:

- Buscar música tema por tema y carpeta por carpeta, incluida la SD
  (carpeta autorizada con SAF + biblioteca del sistema por MediaStore).
- Dos decks (A y B) con reproducción simultánea y crossfade en vivo
  configurable (4 / 8 / 12 / 20 segundos, curva de igual potencia).
- Jingles/pisadores sobre la música sin cortarla, con ducking
  (la música baja mientras suena el jingle).
- Exportar la mezcla como archivo **MP3** (192 kbps) guardado en el teléfono:
  la mezcla se renderiza offline (no se graba lo que suena).
- Interfaz accesible: botones grandes etiquetados para TalkBack.

## Puesta en marcha con EAS (APK instalable)

Este proyecto usa un módulo nativo propio (`modules/media-store`, MediaStore)
y `react-native-audio-api`. Por eso **no corre en Expo Go**: hay que compilar
un build propio.

```bash
npm install
npx eas login
npx eas init            # crea el projectId y lo escribe en app.json
npx eas build -p android --profile preview   # genera el .apk instalable
```

El perfil `preview` de `eas.json` ya está configurado con
`distribution: internal` y `android.buildType: apk`, que es lo que EAS
necesita para entregar un APK en vez del `.aab` de tienda.

## Notas de alcance de esta primera entrega

- La exportación guarda el MP3 en el directorio propio de la app
  (`Paths.document`). Moverlo a `Music/` compartida con MediaStore queda
  para la siguiente iteración.
- La codificación MP3 usa `lamejs` (JS): alcanza para mezclas cortas/medias;
  para mezclas muy largas conviene un codificador nativo. La interfaz
  `encodePcmToMp3File` es el único punto a reemplazar.
- La elección de un archivo de jingle suelto usa el selector de carpetas por
  simplicidad de la primera entrega; el selector de archivo en la misma
  pantalla es un paso menor (expo-document-picker ya está como dependencia).
- El crossfade de exportación usa dos temas encadenados con solape
  configurable; el orden de la cola se baraja al exportar.

## Verificación hecha

- Motor de mezcla (`src/lib/mixEngine.ts`) compilado y probado con audio
  sintético: solape de crossfade correcto (4s + 4s con 2s de fundido = 6s),
  nivel en el medio del fundido dentro de rango, plan vacío rechazado.
- `npm install` completo y `tsc --noEmit` de toda la app: pendientes de
  correr en una máquina con espacio (el entorno de generación cortó la
  instalación por límite de disco). El primer `eas build` los va a ejercitar.
