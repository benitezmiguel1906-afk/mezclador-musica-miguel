@echo off
title Subir cambios a GitHub - Mezclador de Miguel
cd /d %~dp0
echo Revisando tu sesion de GitHub...
gh auth status
if errorlevel 1 (
  echo.
  echo Todavia no iniciaste sesion. Corriendo: gh auth login
  echo Segui las preguntas: GitHub.com / Login with a web browser / HTTPS / Yes
  gh auth login
)
echo.
echo Agregando cambios...
git add -A
echo.
echo Guardando cambios...
git commit -m "Arreglos para compilar APK"
echo.
echo Subiendo a GitHub...
git push
echo.
echo Listo. GitHub Actions deberia compilar el APK solo.
pause
