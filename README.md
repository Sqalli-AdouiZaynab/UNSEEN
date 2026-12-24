# UNSEEN

**Soft skills should be demonstrated through observable actions, not simply claimed on a CV.**

UNSEEN is an AI-powered serious game. A learner enters a realistic professional situation, talks freely with an AI character, and experiences the consequences. A final report links the behaviors they demonstrated to skill criteria, citing their own messages as evidence.

> Scores are provisional educational assessments, not scientifically validated certifications.

## The MVP

One mission: **resolve a workplace conflict with a frustrated colleague.**

- A small 3D office with a fixed camera and one AI character (calm, annoyed, angry)
- Free-text dialogue, at most eight learner messages
- Trust and frustration meters, from 0 to 5
- One surprise event at turn four
- Three outcomes: resolved, escalated, unresolved
- An evidence-backed feedback report

The language model runs locally through Ollama, so conversations stay on the machine.

## Stack

| Part | Technology |
|---|---|
| Backend | Java 21, Spring Boot 4.2, Spring AI 2.1, Maven |
| AI | Ollama with `qwen2.5:3b` |
| Frontend (from Task 5) | React, TypeScript, Vite, React Three Fiber |
| Storage | In memory; the mission is defined in JSON |

## Running the backend

You need JDK 21 with `JAVA_HOME` set. Maven is provided by the wrapper.

```powershell
cd backend
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

It listens on http://localhost:8080. AI dialogue also needs [Ollama](https://ollama.com) running, with the model downloaded:

```powershell
ollama pull qwen2.5:3b
```

`OLLAMA_BASE_URL` and `OLLAMA_MODEL` override the defaults.

Then, in another terminal, play a turn:

```powershell
$session = Invoke-RestMethod -Method Post http://localhost:8080/api/sessions
Invoke-RestMethod -Method Post "http://localhost:8080/api/sessions/$($session.id)/messages" -ContentType 'application/json' -Body '{"content":"I am sorry I was late."}'
```

Once the session has finished (turn five to eight), get its report:

```powershell
Invoke-RestMethod "http://localhost:8080/api/sessions/$($session.id)/report" | ConvertTo-Json -Depth 5
```

## Status

Task 4 of 7: a complete simulation and its evidence-backed feedback report work through the REST API. The interface comes next. See [CLAUDE.md](CLAUDE.md) for the architecture and roadmap, and [the class diagram](docs/unseen-class-diagram.png) for the domain model.
