# UNSEEN demo

Use PowerShell with Node 24, JDK 21 on PATH and Ollama installed. Run this before the presentation while online.

```powershell
Set-Location D:\UNSEEN\frontend
.\Start-UNSEEN.ps1 -Prepare
```

Preparation checks for the installed `qwen2.5:3b` model, runs Maven tests and packaging, installs locked npm dependencies, tests and builds the UI, then opens http://127.0.0.1:5173. A missing model requires a manual download. Keep the terminal open. For repeat launches use `.\Start-UNSEEN.ps1` without `-Prepare`. After frontend-only edits, use `npm.cmd run build` before restarting. Stop the previous demo before rebuilding.

The launcher reuses a running UNSEEN backend on 8080. If that port belongs to another app, it starts Spring on 18080 or another available local port and points Vite at the same port. Keep using http://127.0.0.1:5173 in the browser. The launcher prints the actual mission URL. Startup logs are under `backend\target\demo-<port>*.log`.

## Rehearse

After changing Java code, rebuild the backend before demonstrating safeguards. Use `-NewBackend` to avoid reusing an older Spring process. For example, from the repository root with JDK 21 on PATH and dependencies already cached, run

```powershell
$env:JAVA_HOME = Split-Path (Split-Path (Get-Command javac.exe).Source)
Set-Location backend
.\mvnw.cmd -o package
if ($LASTEXITCODE) { throw "Backend build failed" }
Set-Location ..\frontend
npm.cmd run build
if ($LASTEXITCODE) { throw "Frontend build failed" }
.\Start-UNSEEN.ps1 -NewBackend -FrontendPort 5196
```

For this port, set `$env:UNSEEN_FRONTEND_PORT = '5196'` before running `npm.cmd run test:live` in another frontend terminal. The test first checks five rejected instruction attempts against an unchanged session, then plays the real mission. It fails on a rejected ordinary turn so the failure can be investigated.

If an earlier demo is occupying the default ports, run `.\Start-UNSEEN.ps1 -NewBackend -OllamaPort 11437 -FrontendPort 5187` and open http://127.0.0.1:5187. This starts an independent Spring instance with the current build. The automated live test below uses the default port 5173.

In another PowerShell window run `Set-Location D:\UNSEEN\frontend` and `npm.cmd run test:live`. This creates one real practice session with scripted learner inputs. It checks the five API routes, meter bounds, event timing, ending, evidence and repeat report retrieval. Allow several minutes on CPU. Open the printed session URL in the same browser, select **View skills passport**, and check the quotes and print preview. Keep session links private.

Launch two minutes before the presentation to let Ollama warm up. The mission can appear before the model is ready. If the launcher started Spring, look for `Ollama warm-up finished` in its log. After 30 idle minutes the model may need to load again.

Choose **Launch episode**, then select **Talk to Alex** above the green hoodie. Click a thought to speak and submit the displayed sentence immediately. To edit it first, use its pencil or keys 1, 2 or 3. You can also inspect the proposal or select **Your own words**. Submit a draft with **Say it** or Enter. Shift+Enter adds a line. Escape backs out of a draft or opens the pause menu. Return to My Library to resume in the same tab.

Respond to the manager's message after turn four. The mission can finish on turns five through eight. At the ending select **View debrief**, then **View skills passport**. Evaluation takes two local model calls and can take several minutes. For a short presentation, keep a completed rehearsal report open in a separate tab as a backup and clearly identify it as the rehearsal. Replay starts a new session. Restarting Spring loses all sessions.

## Dialogue and audio

Use the header speaker to mute or unmute. **Skip** stops the current line. **Replay** speaks it again without submitting another turn. The transcript keeps both sides of the conversation. Switching tabs or opening the pause menu stops speech. Use Replay when you return.

Both characters use installed English browser voices. When these are unavailable, the Windows Vite server can synthesize speech using the installed Windows voices at http://127.0.0.1:5173. Restart the preview server after updating Vite configuration. The local speech route requires a loopback connection and a matching origin. It reads plain text and returns in-memory audio and word timestamps. It does not save voice files or contact a cloud voice service. A static host or a phone without installed voices will still show captions. Word highlighting depends on the voice engine providing timing information.

The demo profile only shows the current session. Sound starts on interaction. Use Audio settings to adjust ambience and effects. Only sound settings persist in local storage.

## Reliability and scoring

Java checks model output before committing each turn. A blocked instruction returns 422. If the character response fails validation or generation, the server returns 503 and preserves the last completed turn. Edit or retry the draft. For a lost connection, check the latest turn before sending again. A failed evaluation can be retried at the ending.

Only submitted learner text is scored. Selecting a thought submits its words. Playback, automatic gestures, waves and claims about voice or gestures provide no measured behavioral evidence. The evaluation model proposes labels and chooses scores and coaching tips within Java-defined limits. Java verifies textual support for the four workplace rubrics, maps citations to this session and rechecks score bounds before storing the report. A missing score means insufficient supported evidence. These conservative English-language checks can miss paraphrases and unsupported claims.

Look for `AI safeguard category=` in the current Spring log under `backend/target/demo-<port>.log`. Each line gives the cumulative count for that category in the current process. Read the last count per category, without summing the cumulative totals. An unsupported label is discarded, while invalid references, malformed model output and inconsistent state cause rejection. Diagnostics omit messages, prompts and raw model output.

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
