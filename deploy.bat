@echo off
cd /d "%~dp0"
firebase deploy --only hosting:procentralizeapp --project kukusanmy
pause
