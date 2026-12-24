# UNSEEN demo

Use PowerShell with Node 24, JDK 21 on PATH and Ollama installed. Run this before the presentation while online.

```powershell
Set-Location D:\UNSEEN\frontend
.\Start-UNSEEN.ps1 -Prepare
```

Preparation checks Ollama, pulls `qwen2.5:3b` if missing, runs Maven tests and packaging, installs locked npm dependencies, tests and builds the UI, then opens http://127.0.0.1:5173. Keep the terminal open. For repeat launches use `.\Start-UNSEEN.ps1` without `-Prepare`. Prepare again after code changes. Stop the previous demo before rebuilding.

The launcher reuses a running UNSEEN backend on 8080. If that port belongs to another app, it starts Spring on 18080 or another available local port and points Vite at the same port. Keep using http://127.0.0.1:5173 in the browser. The launcher prints the actual mission URL. Startup logs are under `backend\target\demo-<port>*.log`.

## Rehearse

In another PowerShell window run `Set-Location D:\UNSEEN\frontend` and `npm.cmd run test:live`. This creates one real practice session with scripted learner inputs. It checks the five API routes, meter bounds, event timing, ending, evidence and repeat report retrieval. Allow several minutes on CPU. Open the printed session URL in the same browser, select **View skills passport**, and check the quotes and print preview. Keep session links private.

For the presentation, open the root URL, select **Briefing**, then **Talk to Alex**. Submit with Enter. Shift+Enter adds a line. Respond to the new development on turn four. At the ending select **See my debrief**, then **View skills passport**. Restarting Spring loses all sessions.

## Manual startup

If the launcher fails, open the Ollama desktop app and run the following in PowerShell. Skip the pull if the model appears in the list.

```powershell
$ollama = "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe"
& $ollama list
& $ollama pull qwen2.5:3b
Set-Location D:\UNSEEN\backend
$env:JAVA_HOME = Split-Path (Split-Path (Get-Command javac.exe).Source)
.\mvnw.cmd test
$env:SERVER_PORT = '18080'
.\mvnw.cmd spring-boot:run
```

In another window, verify Spring and start Vite. Skip `npm.cmd ci` if the dependencies are already installed and working.

```powershell
$env:UNSEEN_API_PORT = '18080'
Invoke-RestMethod http://127.0.0.1:18080/api/missions
Set-Location D:\UNSEEN\frontend
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 5173 --strictPort --open
```
