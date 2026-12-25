# Run in a fresh PowerShell window. -Prepare rebuilds both projects and runs their tests.
param([switch]$Prepare, [switch]$NewBackend, [ValidateRange(1,65535)][int]$OllamaPort = 11434,
      [ValidateRange(1,65535)][int]$FrontendPort = 5173)
$ErrorActionPreference = 'Stop'
$backend = (Resolve-Path "$PSScriptRoot\..\backend").Path
$jar = Join-Path $backend 'target\unseen-backend-0.0.1-SNAPSHOT.jar'
# A running Windows demo can lock the normal JAR during Spring's repackaging step.
$alternate = Join-Path $backend 'target\unseen-office.jar'
if (!$Prepare -and (Test-Path $alternate) -and
    (!(Test-Path $jar) -or (Get-Item $alternate).LastWriteTime -gt (Get-Item $jar).LastWriteTime)) {
    $jar = $alternate
}
$spring = $null
$oldHome = $env:JAVA_HOME
$oldModel = $env:OLLAMA_MODEL
$oldHost = $env:OLLAMA_HOST
$oldUrl = $env:OLLAMA_BASE_URL
$oldApiPort = $env:UNSEEN_API_PORT

function Get-LocalJson($url) {
    try { Invoke-RestMethod -Uri $url -TimeoutSec 3 -ErrorAction Stop }
    catch { return $null }
}

function Get-AvailableApiPort {
    # Prefer the usual Spring port, then a stable alternative, then let Windows choose.
    foreach ($port in 8080, 18080, 0) {
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
        try {
            $listener.ExclusiveAddressUse = $true
            $listener.Start()
            return $listener.LocalEndpoint.Port
        } catch [System.Net.Sockets.SocketException] {
            Write-Host "Port $port is unavailable. Trying another local port."
        } finally { $listener.Stop() }
    }
    throw 'No available local port for Spring Boot.'
}

Push-Location $PSScriptRoot
try {
    $env:JAVA_HOME = Split-Path (Split-Path (Get-Command javac.exe).Source)
    $java = Join-Path $env:JAVA_HOME 'bin\java.exe'
    if ((& $java --version | Select-Object -First 1) -notmatch '^(openjdk|java) 21[. ]') {
        throw 'Put JDK 21 bin first on PATH for this terminal.'
    }
    $env:OLLAMA_MODEL = 'qwen2.5:3b'
    $env:OLLAMA_HOST = "127.0.0.1:$OllamaPort"
    $env:OLLAMA_BASE_URL = "http://$env:OLLAMA_HOST"
    $tags = "$env:OLLAMA_BASE_URL/api/tags"
    $ollama = "$HOME\AppData\Local\Programs\Ollama\ollama.exe"
    if (!(Test-Path $ollama)) { $ollama = (Get-Command ollama.exe).Source }
    $models = Get-LocalJson $tags
    if (!$models) {
        Start-Process -FilePath $ollama -ArgumentList 'serve' -WindowStyle Hidden
        for ($i=0; $i -lt 10 -and !$models; $i++) {
            Start-Sleep -Seconds 1
            $models = Get-LocalJson $tags
        }
    }
    if (!$models) { throw "Ollama did not respond on $env:OLLAMA_HOST. Check the Ollama app." }
    if ($models.models.name -notcontains $env:OLLAMA_MODEL) {
        throw 'qwen2.5:3b is missing. If you want to download it, run ollama pull qwen2.5:3b and restart.'
    }
    if ($Prepare -or !(Test-Path $jar)) {
        Push-Location $backend
        try {
            & .\mvnw.cmd package
            if ($LASTEXITCODE -ne 0 -or !(Test-Path $jar)) { throw 'Backend tests or packaging failed.' }
        } finally { Pop-Location }
    }
    if ($Prepare -or !(Test-Path 'node_modules\.bin\vite.cmd')) {
        # Cache the official module before replacing any existing offline installation.
        & npm.cmd cache add three@0.179.0
        if ($LASTEXITCODE -ne 0) { throw 'Three.js unavailable. Existing installation preserved.' }
        & npm.cmd ci --prefer-offline --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'Frontend installation failed.' }
    }
    if ($Prepare -or !(Test-Path 'dist\index.html')) {
        & npm.cmd test
        if ($LASTEXITCODE -ne 0) { throw 'Frontend tests failed.' }
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
    }
    $apiPort = 8080
    $data = if (!$NewBackend) { Get-LocalJson "http://127.0.0.1:$apiPort/api/missions" }
    if ($data.id -notcontains 'workplace-conflict') {
        $apiPort = Get-AvailableApiPort
        $missions = "http://127.0.0.1:$apiPort/api/missions"
        $log = "$backend\target\demo-$apiPort"
        $arguments = @('-jar', ('"' + $jar + '"'), '--server.address=127.0.0.1', "--server.port=$apiPort")
        Write-Host "Starting Spring Boot on $apiPort"
        $spring = Start-Process -FilePath $java -ArgumentList $arguments -WorkingDirectory $backend -WindowStyle Hidden -PassThru -RedirectStandardOutput "$log.log" -RedirectStandardError "$log-error.log"
        $data = $null
        for ($i=0; $i -lt 45 -and !$spring.HasExited; $i++) {
            Start-Sleep -Seconds 1
            $data = Get-LocalJson $missions
            if ($data.id -contains 'workplace-conflict') { break }
        }
        if ($spring.HasExited -or $data.id -notcontains 'workplace-conflict') {
            Get-Content "$log.log","$log-error.log" -Tail 15 -ErrorAction SilentlyContinue
            throw "Spring did not serve workplace-conflict at $missions. See $log.log and $log-error.log."
        }
    }
    $env:UNSEEN_API_PORT = "$apiPort"
    Write-Host "Mission ready at http://127.0.0.1:$apiPort/api/missions"
    Write-Host 'Keep this window open. Press Ctrl+C to stop the demo.'
    & npm.cmd run preview -- --host 127.0.0.1 --port $FrontendPort --strictPort --open
    if ($LASTEXITCODE -ne 0) { throw "Preview failed. Check port $FrontendPort." }
} finally {
    if ($spring -and !$spring.HasExited) { $spring.Kill() }
    $env:JAVA_HOME = $oldHome
    $env:OLLAMA_MODEL = $oldModel
    $env:OLLAMA_HOST = $oldHost
    $env:OLLAMA_BASE_URL = $oldUrl
    $env:UNSEEN_API_PORT = $oldApiPort
    Pop-Location
}
