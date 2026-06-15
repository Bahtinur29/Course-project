@echo off
chcp 65001 >nul
title Планировщик задач — веб-интерфейс
echo.
echo Запуск веб-интерфейса...
echo После запуска откройте в браузере: http://localhost:3000
echo.
node server.js
pause
