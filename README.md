# 👻 ghost-trace-cli

> **Ghost in the Machine: Autonomous, local-first terminal autopsy agent with Ponytail simplicity and zero-code guardrails.**

`ghost-trace-cli` is an open-source, globally installable CLI tool (`npm install -g ghost-trace-cli`) designed specifically for beginner coders, students, and developers learning new languages. It runs inside any terminal (VS Code, Windows Terminal, iTerm2, macOS Terminal) without requiring web frontends or GUI dashboards.

Instead of acting as a copy-paste code generator that hinders learning, `ghost-trace-cli` acts as an autonomous, read-only "Spectral Autopsy" agent. Whenever an error or crash occurs across a complex full-stack project, the tool intercepts the stack trace, investigates the project files to backtrack the chain of errors, and displays a friendly, structured diagnostic report at the bottom of the terminal.

---

## 💡 Beginner-First Philosophy & Bracketed Technical Terms

Beginners don't need intimidating corporate buzzwords or senior-dev jargon ("explicitly casts to numeric type", "guard check", "unhandled promise rejection"). 

Ghost Trace explains what went wrong in **warm, forgiving, everyday English first**. Any official software or industry terms are placed inside brackets: `[technical term: ...]`. 

For example:
- *"The variable was completely empty, so trying to ask it for data caused the app to crash. [technical term: null pointer / TypeError]"*
- *"Check if the data actually exists before using it. [technical term: guard check]"*
- *"Convert this setting from plain text into a real number. [technical term: type casting / parseInt]"*
- *"Add a safety net around this call so if the server fails, your whole app won't crash. [technical term: error handling / try-catch block]"*

---

## 🔒 The Zero-Code Mandate

The tool **strictly never outputs code syntax, code snippets, or copy-paste fixes**. It only outputs:
1. **The exact corrupted / faulty files and line numbers** in the failure chain.
2. **How the failure cascaded** from the origin file to the crash site in simple terms.
3. **A step-by-step plain-English debugging plan** telling the developer which files to fix in which exact order, and what logic/state to fix.

Developers can take this conceptual guidance to ChatGPT, Gemini, or fix it by hand to truly understand their architecture and learn debugging.

---

## 🧘 Native Ponytail Anti-Over-Engineering Integration

`ghost-trace-cli` natively bundles the **Ponytail** ruleset (`src/agent/ponytail-rules.txt`) into its core prompt engine. When diagnosing a crash:
- It applies the **Ladder of Laziness**: first checks if the logic is needed, reuses existing codebase patterns, reaches for standard library features, and enforces the smallest complete fix.
- It champions **deletion over addition**: recommends removing dead or redundant branches rather than inventing complex wrappers or adding external dependencies.

---

## 🚀 Quick Start

### 1. Requirements
- Node.js `>= 18.0.0`
- [Ollama](https://ollama.com) running locally with `qwen2.5-coder:7b` (Ghost Trace will prompt with install commands if Ollama is not yet installed).

### 2. Global Installation
```bash
npm install -g ghost-trace-cli
```
*(Zero native C++ compilation bindings; installs cleanly on Windows, macOS, and Linux without node-gyp).*

### 3. Usage & Commands

```bash
# Start an interactive monitored terminal session
ghost on

# Mute the interceptor
ghost off

# Check Ollama connection & agent status
ghost status

# Run any command directly under Ghost supervision
ghost run npm run dev
ghost run node server.js
ghost run python app.py

# Configure local options
ghost config model llama3.1:8b
ghost config debounceMs 600
```

---

## 📋 Exact Terminal Autopsy Output

```
╭───────────────────────── 👻 GHOST IN THE MACHINE: AUTOPSY REPORT ──────────────────────────╮
│                                                                                            │
│ 🔍 AGENT INVESTIGATION TRAIL                                                               │
│   Inspected 3 files across 1 directory to trace how the error cascaded.                    │
│                                                                                            │
│ ⚠️ CORRUPTED / FAULTY FILES DETECTED (1 File in Chain)                                     │
│   • [Crash Site]     test/fixtures/broken-app/routes/generate.route.js            (Line 7) │
│                                                                                            │
│ 🔗 CHAIN OF ERRORS (What happened in simple terms)                                         │
│   1. test/fixtures/broken-app/routes/generate.route.js (Line 7)                            │
│      └─ The `client` variable is `null`, so trying to call `.request` on it causes an      │
│         error. [technical term: null pointer]                                              │
│                                                                                            │
│ 🛠️ STEP-BY-STEP DEBUGGING PLAN (Solve in this exact order)                                 │
│                                                                                            │
│   STEP 1: Solve `test/fixtures/broken-app/routes/generate.route.js` (Line 7)               │
│   • What to do: Add a check to make sure `client` is not `null` before calling `.request`  │
│     on it. If `client` is `null`, log an error message and return a default response.      │
│     [technical term: guard check]                                                          │
│                                                                                            │
╰────────────────────────────────────────────────────────────────────────────────────────────╯
```

---

## 🛡️ Privacy & Secret Sanitization
Ghost Trace runs 100% locally and never sends code outside your machine. Additionally, an automatic pre-flight scrubber redacts:
- API keys (`sk-...`, `ghp_...`, `AKIA...`)
- Bearer tokens & JWTs
- Database connection strings (`postgres://...`, `mongodb://...`)
- `.env` secrets and credentials

---

## 🧪 Testing

```bash
cd C:\ghost_trace_cli
npm test
```

Tests run using Node.js's native test runner (`node --test`), verifying trace parsing, multi-file symbol backtracking, secret scrubbing, aggressive zero-code stripping, and Ponytail prompt injection.

---

## 📄 License
MIT
