@echo off
setlocal
if exist "%LOCALAPPDATA%\Programs\Antigravity\Antigravity.exe" (
  set ELECTRON_RUN_AS_NODE=1
  "%LOCALAPPDATA%\Programs\Antigravity\Antigravity.exe" %*
  exit /b %errorlevel%
)
where node >nul 2>nul
if %errorlevel%==0 (
  node %*
  exit /b %errorlevel%
)
if exist "%ProgramFiles%\nodejs\node.exe" (
  "%ProgramFiles%\nodejs\node.exe" %*
  exit /b %errorlevel%
)
exit /b 1
