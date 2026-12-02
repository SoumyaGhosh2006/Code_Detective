import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitizeAutopsyPayload } from './validator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PONYTAIL_RULES_PATH = path.join(__dirname, 'ponytail-rules.txt');

export function loadPonytailRules() {
  try {
    return fs.readFileSync(PONYTAIL_RULES_PATH, 'utf8').trim();
  } catch (err) {
    return `You are a lazy senior developer. The best code is the code never written. Solve the whole problem with the least new code. Deletion over addition. Standard library over new packages.`;
  }
}

export function formatCrashWindow(snippet, targetLine, radius = 5) {
  if (!snippet || typeof snippet !== 'string') return '';
  const lines = snippet.split(/\r?\n/);
  const parsed = [];

  for (const line of lines) {
    const match = line.match(/^\s*(?:>>>\s*)?(\d+):\s?(.*)$/);
    if (match) {
      parsed.push({ num: parseInt(match[1], 10), text: match[2] });
    }
  }

  if (parsed.length === 0) return snippet;

  const minLine = Math.max(1, targetLine - radius);
  const maxLine = targetLine + radius;
  const windowed = parsed.filter(l => l.num >= minLine && l.num <= maxLine);
  const active = windowed.length > 0 ? windowed : parsed;

  return active
    .map(l => `${l.num === targetLine ? '>>>' : '   '} ${l.num}: ${l.text}`)
    .join('\n');
}

export function buildSystemPrompt() {
  const ponytailRules = loadPonytailRules();

  return `You are Ghost Autopsy, a patient and beginner-friendly terminal diagnostic agent.

${ponytailRules}

DIAGNOSTIC 4-STAGE PIPELINE (FOLLOW IN EXACT ORDER):
- Stage 1 (Parse Literal Exception): Treat the final exception line (EXCEPTION_LINE: ExceptionType: message) and the bottom-most project frame (marked with >>>) as absolute ground truth.
- Stage 2 (Evidence Verification): Only reference syntax, brackets, variables, methods, or types that literally appear in the provided code snippet. Never invent tokens, brackets, lists, or bugs not visible in the snippet.
- Stage 3 (Root-Cause Isolation): Directly explain why the crashing line (>>>) triggered the Stage 1 exception. Do not blame earlier lines unless the snippet proves they caused the crash. If it is a third-party SDK or library error and you are not 100% sure of the exact API, state what the error literally means and point the user to the library's official documentation instead of guessing.
- Stage 4 (Zero-Code Fix Plan): Give a concise, beginner-friendly conceptual fix plan matching the requested JSON output format.

BEGINNER-FRIENDLY EXPLANATIONS & BRACKETED TERMS:
- Explain what happened in everyday words first, and place formal technical terms inside square brackets [technical term: ...].
- Example: "The object does not have the method you tried to call [technical term: AttributeError]."

STRICT ZERO-CODE MANDATE:
1. You must NEVER output code blocks, code syntax, variable assignments, function definitions, or copy-paste fixes.
2. Under "what_went_wrong" and "action_instruction", explain the issue and the fix using PLAIN-ENGLISH CONCEPTS ONLY.
3. Suggest the minimal, simplest fix following the Ponytail principles above (deletion over addition, standard language features over new wrappers or packages).
4. Return ONLY a valid JSON object matching the requested schema.`;
}

export function buildDiagnosticPrompt(parsedTrace, failureChain) {
  const exceptionLine = `${parsedTrace.errorType}: ${parsedTrace.errorMessage}`;
  const chainContext = failureChain.chain.map(f => {
    const windowedSnippet = formatCrashWindow(f.snippet, f.line_number, 5);
    return `[Role: ${f.role}] File: ${f.file_path} (Line ${f.line_number})
Code Window (±5 lines around crash line, >>> marks crashing line):
${windowedSnippet}
`;
  }).join('\n---\n');

  return `EXCEPTION_LINE: ${exceptionLine}
CRASH_SITE: ${parsedTrace.crashSite.relativePath}:${parsedTrace.crashSite.lineNumber}

VERIFIED PROJECT CODE CASCADE:
${chainContext}

TASK:
1. Follow Stages 1-4 strictly using ONLY literal evidence from EXCEPTION_LINE and the >>> marked line(s).
2. Explain in beginner-friendly everyday words with formal terms inside [technical term: ...].
3. Formulate the simplest, smallest debugging step following Ponytail's Ladder of Simplicity.
4. Do NOT output any code syntax.

Return a JSON object with this exact schema:
{
  "files_inspected_count": ${failureChain.files_inspected_count},
  "corrupted_files": [
    {
      "role": "Origin | Propagation | Crash Site",
      "file_path": "string",
      "line_number": 123
    }
  ],
  "error_chain": [
    {
      "step_number": 1,
      "file_path": "string",
      "line_number": 123,
      "what_went_wrong": "Everyday plain English explanation. Technical terms in brackets like [technical term: AttributeError]. No code syntax."
    }
  ],
  "step_by_step_resolution": [
    {
      "order": 1,
      "target_file": "string",
      "target_line": 123,
      "action_instruction": "Everyday plain English step explaining what to do. Technical terms in brackets. No code syntax."
    }
  ]
}`;
}

export async function runAutopsyAgent(parsedTrace, failureChain, config) {
  const host = config.ollamaHost || 'http://localhost:11434';
  const model = config.model || 'qwen2.5-coder:7b';

  const systemPrompt = buildSystemPrompt();
  const userPrompt = buildDiagnosticPrompt(parsedTrace, failureChain);

  try {
    const res = await fetch(`${host}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: userPrompt,
        system: systemPrompt,
        format: 'json',
        stream: false,
        options: {
          temperature: 0.0,
          top_p: 0.1
        }
      })
    });

    if (!res.ok) {
      throw new Error(`Ollama API returned HTTP ${res.status}: ${res.statusText}`);
    }

    const data = await res.json();
    const rawResponse = data.response;

    // Pass through Aggressive Zero-Code Sanitizer Gate
    return sanitizeAutopsyPayload(rawResponse, failureChain);
  } catch (err) {
    // If Ollama is unreachable or fails mid-run, generate a beginner-friendly deterministic fallback
    return generateDeterministicFallback(parsedTrace, failureChain);
  }
}

function generateDeterministicFallback(parsedTrace, failureChain) {
  const corrupted = failureChain.chain.map(f => ({
    role: f.role,
    file_path: f.file_path,
    line_number: f.line_number
  }));

  const chain = failureChain.chain.map((f, idx) => ({
    step_number: idx + 1,
    file_path: f.file_path,
    line_number: f.line_number,
    what_went_wrong: f.role === 'Crash Site'
      ? `Line ${f.line_number} stopped with "${parsedTrace.errorMessage}" [technical term: ${parsedTrace.errorType}].`
      : `Passed data to the next step without checking if it actually exists or is the right type [technical term: unvalidated parameter].`
  }));

  const steps = failureChain.chain.map((f, idx) => ({
    order: idx + 1,
    target_file: f.file_path,
    target_line: f.line_number,
    action_instruction: f.role === 'Origin'
      ? 'Make sure this setting has a safe default value so it is never left empty [technical term: fallback default].'
      : f.role === 'Propagation'
      ? 'Check if the data is valid before passing it along to dependent parts [technical term: guard check / validation].'
      : 'Check the exact property or method name on this line against the library documentation [technical term: API reference check].'
  }));

  return {
    files_inspected_count: failureChain.files_inspected_count,
    corrupted_files: corrupted,
    error_chain: chain,
    step_by_step_resolution: steps
  };
}
