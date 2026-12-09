@echo off
setlocal EnableExtensions DisableDelayedExpansion
if /i "%~1"=="codex" goto selectNode
if /i "%~1"=="claude-code" goto selectNode
echo Usage: install-windows.cmd codex ^| claude-code [project] 1>&2
exit /b 2

:selectNode
set "runtime="
for /f "delims=" %%N in ('where.exe $PATH:node.exe 2^>nul') do (
    "%%N" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>nul
    if not errorlevel 1 (
        set "runtime=%%N"
        goto install
    )
)
if /i "%~1"=="claude-code" if not defined LOCALAPPDATA exit /b 1
set "arch=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "arch=%PROCESSOR_ARCHITEW6432%"
if /i "%arch%"=="AMD64" goto x64
if /i "%arch%"=="ARM64" goto arm64
if /i "%arch%"=="x86" goto x86
echo Unsupported Windows architecture: %arch% 1>&2
exit /b 1

:x64
set "arch=x64"
set "digest=247e9693d316da9857e44990e5e11709f596f18112251b8026ec6eed80bdf38a"
goto managed

:arm64
set "arch=arm64"
set "digest=c2eaa48231229b966bfef21554df203221862a9fc94ec2a6908aad5eaa6c0ba0"
goto managed

:x86
set "arch=x86"
set "digest=a6f12cfaa84f16d1cfb36ccca361e155acee9e8a4e47fdc3a684cda361ad245a"

:managed
set "version=v22.23.5"
set "runtime=%LOCALAPPDATA%\Changeus\runtimes\node-%version%-win-%arch%\node.exe"
set "download=https://nodejs.org/dist/%version%/win-%arch%/node.exe"
if /i "%~1"=="codex" set "runtime=%CD%\.changeus\runtimes\node-%version%-win-%arch%\node.exe"
rem Publish only a verified download. Concurrent installers may use the same cache.
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command ^
  "$ErrorActionPreference='Stop'; $target=$env:runtime; function Valid($p) { (Test-Path -LiteralPath $p -PathType Leaf) -and ((Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -eq $env:digest) }; if (Valid $target) { exit 0 };" ^
  "$dir=[IO.Path]::GetDirectoryName($target); [void][IO.Directory]::CreateDirectory($dir); $tmp=[IO.Path]::Combine($dir,[guid]::NewGuid().ToString()); try {" ^
  "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri $env:download -OutFile $tmp; if (!(Valid $tmp)) { throw 'Node download checksum mismatch' };" ^
  "try { if ([IO.File]::Exists($target)) { [IO.File]::Replace($tmp,$target,$null) } else { [IO.File]::Move($tmp,$target) } } catch { if (!(Valid $target)) { throw } } } finally { [IO.File]::Delete($tmp) }"
if errorlevel 1 exit /b 1

:install
"%runtime%" "%~dp0install.mjs" %*
exit /b %errorlevel%
