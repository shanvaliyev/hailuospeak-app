## App Context

Hailuospeak Speech is a small FastAPI service that supports Hailuospeak, a desktop web app for English learners practicing echo and shadowing exercises. The core audience skews younger and mostly female, so the product experience should stay approachable, gentle, focused, and easy to trust.

This service owns speech and audio processing for Hailuospeak: Whisper-style transcription, alignment, pronunciation analysis, and AI-assisted feedback. Keep it focused on turning recordings and reference text into useful speech-learning results.

The main learning flow is sentence-based shadowing: play audio, follow along with text, record a spoken repeat, and receive feedback on fluency, pronunciation, and coherence.

## Stack

- **Framework**: FastAPI
- **Runtime**: Python 3.11+
- **Package manager**: uv
- **Audio/AI**: WhisperX and related Python speech tooling
- **API style**: JSON APIs with explicit request and response models

Run the app locally with:

```bash
fastapi dev
```

## Coding Style

- Prefer simple, straightforward code with clear intent and minimal indirection.
- Write idiomatic Python and favor FastAPI and Pydantic conventions over custom framework patterns.
- Prefer inlined code when there are only a few cases. Extract functions or modules only when they make the code easier to read, test, or reuse.
- Do not introduce service objects, processors, managers, pipelines, registries, or generic helper layers by default.
- Accept small duplication when it keeps behavior obvious. Do not extract for neatness alone.
- Use clear, conventional names. Favor full words, positive names, and domain terms like `transcript`, `segment`, `alignment`, `recording`, `pronunciation`, and `feedback`.
- Prefer domain-shaped data over loose dictionaries once data crosses an API or module boundary.
- Keep comments rare. Add them only when intent is non-obvious, audio/AI behavior is surprising, or a long flow needs orientation.
- Prefer failing loudly for programmer errors and impossible states. Do not add defensive type checks for data shapes the app owns.
- Avoid exception-heavy control flow. Catch exceptions only when the failure is expected, user-facing, or needed to clean up resources.
- Be explicit over clever. Prefer plain conditionals and named functions over metaprogramming or generic abstractions.

## FastAPI Preferences

- Keep route handlers readable and focused on request flow: validate input, call the speech/audio logic, and return a shaped response.
- It is fine for a small route handler to contain route-specific logic. Move code out only when the extraction materially improves clarity.
- Use Pydantic models for request and response bodies.
- Add return types to path operations whenever practical so FastAPI can validate, filter, document, and serialize responses.
- Prefer `typing.Annotated` for `Path`, `Query`, `Header`, `File`, `Form`, and `Depends`.
- Do not use `...` as a required default in FastAPI parameters or Pydantic models.
- Keep dependencies explicit. Use `Depends` for real request dependencies, not as a general-purpose service locator.
- Prefer direct JSON responses through typed return values. Reach for custom responses only when streaming, files, or status handling require it.
- Keep API errors user-facing and specific. Use `HTTPException` for expected client or processing failures.

## Project Shape

- Keep the project small until growth requires structure.
- Start with direct modules such as `main.py`, `schemas.py`, `speech.py`, or `settings.py` before introducing packages.
- Avoid generic `services`, `managers`, `processors`, or `utils` modules unless the name describes a real boundary.
- Keep product concerns outside this service unless the speech interface requires them. This app should stay focused on audio processing and speech-learning results.

## Testing Preferences

- Test critical behavior only. Every test should justify its existence.
- Prefer integration-style API tests for request and response behavior.
- Use focused unit tests for speech parsing, scoring, alignment shaping, and other pure logic.
- Avoid tests that require large model downloads by default. Use small fixtures, fakes, or saved model outputs unless the test is explicitly an integration test.
- Do not reshape production code purely for test convenience.
- Tests should be as clear and direct as the code they validate.

## Review Handoff

- When changing multiple files, include a short recommended review order in the final response.
- Prefer ordering files by how behavior flows through the service: configuration and schemas first, then audio or AI logic, then routes, then tests.
- If there is no strong flow, order files in the sequence that makes the change easiest to understand.
