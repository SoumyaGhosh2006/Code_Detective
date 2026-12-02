# ghost-trace-cli Agent Rules

When modifying the autopsy prompt or Ollama pipeline in `src/agent/orchestrator.js`:

1. **Preserve Scope Boundaries**: Keep prompt/LLM changes isolated to `src/agent/orchestrator.js` and tests in `test/`. Do not refactor `src/shell/*`, `src/security/*`, `src/agent/symbolFollower.js`, or `bin/ghost.js` unless requested.
2. **4-Stage Diagnostic Prompt**: Maintain the 4-stage pipeline in `buildSystemPrompt()`:
   - Stage 1 (Parse Literal Exception): Treat the final exception line (`ExceptionType: message`) and bottom-most project frame as ground truth.
   - Stage 2 (Evidence Verification): Reference only syntax, brackets, variables, or types literally present in the provided snippet. Never invent tokens.
   - Stage 3 (Root-Cause Isolation): Explain why the crashing line triggered the Stage 1 exception without blaming earlier lines unless proven. For uncertain third-party SDK/library errors, state the literal error meaning and point to official docs instead of guessing.
   - Stage 4 (Zero-Code Fix Plan): Provide a beginner-friendly, zero-code conceptual fix plan with `[technical term: ...]` annotations and Ponytail minimal-change principles (`src/agent/ponytail-rules.txt`).
3. **Structured User Payload**: Always pass `EXCEPTION_LINE` and a `±5` line numbered code window around the crash line with a `>>> ` marker on the crashing line.
4. **Locked Sampling Options**: Keep `temperature: 0.0` and `top_p: 0.1` in Ollama API requests to prevent improvisation.
