@echo off
setlocal
set "DIR=%LOCALAPPDATA%\FNW_Launcher"
if not exist "%DIR%" mkdir "%DIR%"
powershell -NoProfile -ExecutionPolicy Bypass -Command "[IO.File]::WriteAllText('%LOCALAPPDATA%\FNW_Launcher\fnw_launch.ps1', [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('cGFyYW0oW3N0cmluZ10kdXJpKQ0KaWYgKC1ub3QgJHVyaSkgeyBleGl0IDAgfQ0KJG0gPSBbcmVnZXhdOjpNYXRjaCgkdXJpLCAicGF0aD0oW14mXSspIikNCmlmICgtbm90ICRtLlN1Y2Nlc3MpIHsgZXhpdCAwIH0NCiRwID0gW1N5c3RlbS5VcmldOjpVbmVzY2FwZURhdGFTdHJpbmcoJG0uR3JvdXBzWzFdLlZhbHVlKS5UcmltKCciJykNCmlmIChUZXN0LVBhdGggLUxpdGVyYWxQYXRoICRwKSB7IFN0YXJ0LVByb2Nlc3MgLUZpbGVQYXRoICRwIH0=')), [Text.UTF8Encoding]::new($false))"
reg add "HKCU\Software\Classes\fnwlaunch" /ve /d "URL:FNW Local Launcher" /f >nul
reg add "HKCU\Software\Classes\fnwlaunch" /v "URL Protocol" /d "" /f >nul
reg add "HKCU\Software\Classes\fnwlaunch\shell\open\command" /ve /d "powershell.exe -WindowStyle Hidden -ExecutionPolicy Bypass -File \"%DIR%\fnw_launch.ps1\" \"%%1\"" /f >nul
echo.
echo ======================================================
echo  FNW Conector PC instalado com sucesso! (fnwlaunch://)
echo  Agora clique em "Abrir no PC" no FNW Dimensions OS.
echo ======================================================
pause