# UNSEEN: project guide

AI-powered serious game for demonstrating soft skills. Solo hackathon project with a tight deadline: a convincing, working MVP beats completeness.

## Working agreement

- Work one roadmap task at a time. **Do not start the next task without the user's approval.**
- Build the smallest working vertical slice. No speculative abstractions.
- Do not introduce a technology or domain entity without explaining it first.
- Run the tests and report actual results.
- When unclear: document a minimal assumption, or ask if it changes the product.

## Commands

Run from `backend/`. Needs `JAVA_HOME` pointing to JDK 21; Maven comes from the wrapper.

```powershell
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

Tests must pass without Ollama running.

## Scope

One mission (workplace conflict), one AI character, free-text dialogue, one feedback report.

Excluded: databases, accounts or authentication, MCP, multiple agents, RAG or vector stores, multiple missions or characters, microservices, unnecessary infrastructure.

## Architecture

Separate `backend/` (Spring MVC REST) and `frontend/` (React, TypeScript, Vite, React Three Fiber).

Backend packages under `com.unseen.backend`:

| Package | Responsibility |
|---|---|
| `controller` | HTTP only; delegates to services |
| `dto` | API request and response shapes |
| `domain` | UML model and simulation rules; no Spring, HTTP or AI imports |
| `service` | Use cases; orchestrates domain, repositories and AI |
| `ai` | Ollama calls through Spring AI; prompts and parsing |
| `repository` | In-memory sessions; mission loaded from `resources/missions/` |
| `config` | Spring configuration |

- Use constructor injection.
- **The AI proposes, Java decides.** The model returns dialogue and deltas; Java validates them and owns all state, the surprise event and the ending.
- Spring AI 2.1.1 is built against Spring Boot 4.2.1: upgrade them together.
- Use `spring.ai.ollama.chat.model`; the `chat.options.*` properties are deprecated.

## API

| Endpoint | Success | Errors (problem+json) |
|---|---|---|
| `GET /api/missions` | 200, list of missions without the surprise event, motivation or criteria | |
| `POST /api/sessions` | 201, session snapshot | |
| `GET /api/sessions/{id}` | 200, last completed session snapshot; `surpriseEvent` is null until it has occurred | 404 unknown session |
| `POST /api/sessions/{id}/messages` with `{"content": "..."}` | 200, updated session snapshot | 400 invalid body, 404 unknown session, 409 turn already running or not allowed, 503 AI failed and nothing recorded |
| `GET /api/sessions/{id}/report` | 200, ending, summary and assessments | 404 unknown session, 409 session not finished, 503 evaluation failed and session unchanged |

## AI behavior

- `AiGateway` (dialogue) and `ReportEvaluator` (report) are the only routes to the model; tests replace them with fakes.
- The JSON schema asks for the deltas before the reply. On ten labelled messages this scored 7/10, against 3/10 with the reply first.
- Keep the worked examples in `CharacterPrompt`. Without them the model returned the same deltas every time.
- After any prompt change, replay real conversations: tests with a fake cannot detect bad judgement.
- The character always replies in English; asked to match the learner, the model mixed languages.
- The surprise event is announced to the model at turn four and stays in its context afterwards. The API returns it as `surpriseEvent`, so the interface never depends on the model mentioning it.
- `OllamaWarmUp` sends one background request at startup (`UNSEEN_AI_WARM_UP=false` disables it). Ollama unloads the model after 30 idle minutes, and the next reply is then slow again.
- Tests that start Spring must set `unseen.ai.warm-up=false`.
- Spring AI retries are off (`max-attempts: 1`), and a call times out after 120 s.

### Evaluation report

- Two calls to the same model: it labels each learner message as showing a skill, its opposite or neither; then it scores and explains the evidence. A single call was tried and missed or rewarded hostile behavior.
- Character messages are never sent to the evaluator.
- Java maps labels to message ids and limits the score: 1-2 for only opposite evidence, 2-3 for mixed, 3-5 for only positive. A skill without evidence gets null and a fixed text.
- Java writes the summary from the scores, because the model praised skills it had scored as problems.
- `SimulationSession.attachReport` is the final check on rubrics and evidence, and stores the report once.
- Rubric criteria in the mission JSON also describe the opposite behavior; the labelling prompt depends on it.

## Domain model

`docs/unseen-class-diagram.png` is authoritative for attributes, relationships and multiplicities.

- `Mission` owns 1 `CharacterProfile`, 1 `SurpriseEvent` and 1..* `SkillRubric`
- `SimulationSession` refers to its mission by `missionId`, and owns 0..* `DialogueMessage` and 0..1 `EvaluationReport`
- `EvaluationReport` owns 1..* `SkillAssessment`

## Business rules

- Trust and frustration stay within 0 to 5 and start from the `Mission` values.
- At most eight learner turns. One turn is one learner message plus the character's reply.
- AI deltas are -1, 0 or +1 for each meter.
- The surprise event fires exactly once, at turn four.
- Endings, decided by Java after each turn, from turn five onward so the learner can respond to the event:
  - `RESOLVED`: trust >= 4 and frustration <= 2
  - `ESCALATED`: frustration == 5 and trust <= 1
  - `UNRESOLVED`: turn eight reached without another outcome
- No messages are accepted after the session finishes.
- A skill score is 1 to 5, or null when evidence is insufficient. Every non-null score cites at least one valid **learner** message ID from the same session.
- A failed AI call leaves the session unchanged: call and validate first, then apply the whole turn.
- Concurrent turns on one session must not corrupt its state.

## Assumptions

The diagram leaves these open. None adds a domain entity.

- UML `+` attributes are exposed through accessors or records, not public mutable fields.
- Enum values: `SessionStatus` = CREATED, IN_PROGRESS, FINISHED; `EndingType` = RESOLVED, ESCALATED, UNRESOLVED; `SpeakerType` = LEARNER, CHARACTER.
- `ending` is null until the session finishes. `applyTurn` calls `finish()` when an ending is reached; `finish()` refuses otherwise.
- The surprise event must leave at least one turn after it.
- `applyTurn` and `finish` need the turn limit and trigger turn, which the diagram keeps in `Mission`; the session receives its `Mission` at creation.
- `SimulationSession.recordTurn` wraps the UML's `applyTurn` so that messages and meters change together.
- A message sent during a running turn is rejected, not queued. Simultaneous report requests wait and share one evaluation.
- The report's ending is read from the session, as `EvaluationReport` has no ending in the UML.
- The character's presentation state (calm, annoyed, angry) is derived from frustration, not stored.

## Roadmap

1. Project structure and backend initialization (done)
2. Mission JSON, in-memory session, one working AI dialogue turn through Ollama (done)
3. Simulation rules, meters, surprise event, endings (done)
4. Evidence-backed evaluation report (done)
5. React text interface connected to the backend
6. Small 3D office, fixed camera, character states
7. Testing, demo preparation, final presentation
