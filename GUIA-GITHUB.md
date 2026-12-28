# Sacar el APK desde GitHub (sin PC potente y sin pagar EAS)

GitHub compila el APK gratis en sus servidores con GitHub Actions
(máquina Ubuntu, con Java y Android incluidos). Vos solo subís el código
y descargás el resultado.

## Paso 1 — Crear el repositorio
1. Entrá a github.com con tu cuenta (la misma de commentik-ids).
2. New repository. Nombre sugerido: `mezclador-musica-miguel`. Público.
3. Create repository.

## Paso 2 — Subir el código
Opción A (desde esta app, si tu teléfono abre GitHub bien):
- En el repo nuevo: "uploading an existing file" y subí el contenido del ZIP
  del proyecto (`mezclador-musica-app.zip`) respetando las carpetas, en
  especial `.github/workflows/`, `src/`, `modules/media-store/` y
  `app.json`, `package.json`.

Opción B (desde una PC):
- Descomprimí el ZIP, inicializá git dentro de la carpeta y hacé push.

## Paso 3 — GitHub compila solo
- Al subir a `main` se dispara el flujo "Compilar APK" (push automático).
- Si el primer push no lo dispara, andá a la pestaña Actions, elegí
  "Compilar APK" y tocá "Run workflow".
- Cuando termina (pocos minutos), abrís la corrida y abajo, en Artifacts,
  descargás `mezclador-debug-apk`. Adentro viene `app-debug.apk`.

## Paso 4 — Instalar en tu teléfono
- Descargá el APK en el teléfono (con Jieshuo en Android, el navegador te
  lo trae sin drama).
- Tocá el APK y elegí Instalar. Android puede pedirte permiso para instalar
  desde el navegador: aceptás solo para esa vez.
- Es un APK debug: funciona igual para probar, pero Android lo marca como
  "depuración". Para la versión final firmada, ver nota abajo.

## Primera corrida: cosas que pueden fallar (y arreglo)
- `npm ci` sin lockfile: el proyecto todavía no trae `package-lock.json`.
  Si Actions se queja, cambiá `npm ci` por `npm install --ignore-scripts`
  en `.github/workflows/build-apk.yml` (ya quedó pensado así).
- Versiones de Expo 58 / RN 0.85: si Gradle pide ajustar alguna versión,
  se corrige en `app.json`/`package.json` y se vuelve a correr el flujo.
- Módulo propio MediaStore: si falla su compilación Kotlin, el error va a
  aparecer en el log de Actions con la línea exacta; se corrige y se pushea
  de nuevo. No rompe el resto de la app: la biblioteca por carpeta SAF
  funciona sin ese módulo.

## Versión final firmada (más adelante)
Está preparado `.github/workflows/build-apk-release.yml`: con un keystore
propio guardado como secrets de GitHub, firmás el release desde Actions.
No lo actives hasta tener el keystore creado y respaldado.
