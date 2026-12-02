import { colors, box } from './boxStyles.js';

// Strip ANSI escape codes
export function stripAnsi(str) {
  return typeof str === 'string' ? str.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '') : '';
}

// Accurately determine character display width in terminal columns
function getCharWidth(codePoint) {
  if (!codePoint) return 0;
  // Variation selectors, zero-width joiner, combining marks
  if (
    (codePoint >= 0xFE00 && codePoint <= 0xFE0F) ||
    codePoint === 0x200D ||
    (codePoint >= 0x0300 && codePoint <= 0x036F)
  ) {
    return 0;
  }
  // Emojis, pictographs, symbols
  if (
    (codePoint >= 0x1F300 && codePoint <= 0x1FAFF) ||
    (codePoint >= 0x2600 && codePoint <= 0x27BF) ||
    (codePoint >= 0x2B50 && codePoint <= 0x2B55) ||
    (codePoint >= 0x231A && codePoint <= 0x23F3)
  ) {
    return 2;
  }
  // CJK fullwidth ranges
  if (
    (codePoint >= 0x1100 && codePoint <= 0x115F) ||
    (codePoint >= 0x2E80 && codePoint <= 0x9FFF) ||
    (codePoint >= 0xAC00 && codePoint <= 0xD7A3) ||
    (codePoint >= 0xF900 && codePoint <= 0xFAFF) ||
    (codePoint >= 0xFF01 && codePoint <= 0xFF60) ||
    (codePoint >= 0xFFE0 && codePoint <= 0xFFE6)
  ) {
    return 2;
  }
  return 1;
}

export function stringDisplayWidth(str) {
  const stripped = stripAnsi(str);
  let w = 0;
  for (const ch of stripped) {
    w += getCharWidth(ch.codePointAt(0));
  }
  return w;
}

// Clean up file paths so they don't have ugly ../../ prefixes
export function cleanPathForDisplay(rawPath) {
  if (!rawPath) return '';
  let p = rawPath.replace(/\\/g, '/');
  p = p.replace(/^(\.\.\/)+/, '');
  if (p.startsWith('ghost_trace_cli/')) {
    p = p.slice('ghost_trace_cli/'.length);
  }
  return p;
}

// Formats text with specific prefixes for first line and continuation lines
function formatBlockWithPrefix(firstPrefix, contPrefix, text, innerWidth) {
  if (!text) return [];
  const words = text.replace(/[\r\n]+/g, ' ').trim().split(/\s+/);
  const lines = [];
  let currentWords = [];
  let isFirst = true;

  for (const word of words) {
    const prefix = isFirst ? firstPrefix : contPrefix;
    const maxLen = innerWidth - stringDisplayWidth(prefix);
    const candidate = [...currentWords, word].join(' ');

    if (stringDisplayWidth(candidate) <= maxLen) {
      currentWords.push(word);
    } else {
      if (currentWords.length > 0) {
        lines.push(`${prefix}${currentWords.join(' ')}`);
        isFirst = false;
      }
      currentWords = [word];
    }
  }

  if (currentWords.length > 0) {
    const prefix = isFirst ? firstPrefix : contPrefix;
    lines.push(`${prefix}${currentWords.join(' ')}`);
  }

  return lines;
}

export function renderAutopsyReport(payload, customWidth = null) {
  // Dynamically calculate terminal width (default 96, max 112, min 86)
  const termCols = process.stdout.columns || 96;
  const width = customWidth || Math.min(112, Math.max(86, termCols - 2));
  const innerWidth = width - 4; // text space between '│ ' and ' │'
  const out = [];

  const topTitle = ' 👻 GHOST IN THE MACHINE: AUTOPSY REPORT ';
  const titleDisplayLen = stringDisplayWidth(topTitle);
  const totalDashes = Math.max(4, width - 2 - titleDisplayLen);
  const leftDashes = Math.floor(totalDashes / 2);
  const rightDashes = totalDashes - leftDashes;

  // Header line
  out.push(
    `${colors.cyan}${box.topLeft}${box.horizontal.repeat(leftDashes)}${colors.bold}${colors.white}${topTitle}${colors.reset}${colors.cyan}${box.horizontal.repeat(rightDashes)}${box.topRight}${colors.reset}`
  );

  function line(content = '') {
    const rawLen = stringDisplayWidth(content);
    const padding = Math.max(0, innerWidth - rawLen);
    out.push(
      `${colors.cyan}${box.vertical}${colors.reset} ${content}${' '.repeat(padding)} ${colors.cyan}${box.vertical}${colors.reset}`
    );
  }

  function blank() {
    line('');
  }

  blank();

  // 1. Investigation Trail
  const inspectedCount = payload.files_inspected_count || (payload.corrupted_files ? payload.corrupted_files.length : 1);
  const dirCount = new Set((payload.corrupted_files || []).map(f => {
    const clean = cleanPathForDisplay(f.file_path);
    return clean.includes('/') ? clean.split('/')[0] : 'root';
  })).size;

  line(`${colors.bold}${colors.cyan}🔍 AGENT INVESTIGATION TRAIL${colors.reset}`);
  line(`  Inspected ${inspectedCount} files across ${dirCount || 1} directory to trace how the error cascaded.`);

  blank();

  // 2. Corrupted / Faulty Files Detected
  const corrupted = payload.corrupted_files || [];
  line(`${colors.bold}${colors.yellow}⚠️ CORRUPTED / FAULTY FILES DETECTED (${corrupted.length} File${corrupted.length === 1 ? '' : 's'} in Chain)${colors.reset}`);

  for (const f of corrupted) {
    const cleanPath = cleanPathForDisplay(f.file_path);
    const roleTag = `[${f.role}]`;
    const lineStr = `(Line ${f.line_number})`;

    const prefix = `  • ${colors.magenta}${roleTag.padEnd(16)}${colors.reset} `;
    const suffix = ` ${colors.gray}${lineStr}${colors.reset}`;
    const availableForPath = innerWidth - (stringDisplayWidth(prefix) + stringDisplayWidth(suffix));

    if (stringDisplayWidth(cleanPath) <= availableForPath) {
      const pathPadding = ' '.repeat(Math.max(1, availableForPath - stringDisplayWidth(cleanPath)));
      line(`${prefix}${cleanPath}${pathPadding}${suffix}`);
    } else {
      line(`  • ${colors.magenta}${roleTag}${colors.reset} ${colors.gray}${lineStr}${colors.reset}`);
      line(`    ${cleanPath}`);
    }
  }

  blank();

  // 3. Chain of Errors (How the failure cascaded in beginner terms)
  line(`${colors.bold}${colors.cyan}🔗 CHAIN OF ERRORS (What happened in simple terms)${colors.reset}`);
  const chain = payload.error_chain || [];
  chain.forEach((step, idx) => {
    const cleanPath = cleanPathForDisplay(step.file_path);
    line(`  ${step.step_number || (idx + 1)}. ${colors.bold}${cleanPath}${colors.reset} ${colors.gray}(Line ${step.line_number})${colors.reset}`);

    const formattedLines = formatBlockWithPrefix('     └─ ', '        ', step.what_went_wrong, innerWidth);
    for (const fLine of formattedLines) {
      line(fLine);
    }
  });

  blank();

  // 4. Step-by-Step Debugging Plan (Forgiving, Beginner-Friendly Guidance)
  line(`${colors.bold}${colors.green}🛠️ STEP-BY-STEP DEBUGGING PLAN (Solve in this exact order)${colors.reset}`);
  blank();

  const steps = payload.step_by_step_resolution || [];
  steps.forEach((step, idx) => {
    const cleanPath = cleanPathForDisplay(step.target_file);
    line(`  ${colors.bold}${colors.yellow}STEP ${step.order || (idx + 1)}:${colors.reset} Solve \`${cleanPath}\` ${colors.gray}(Line ${step.target_line})${colors.reset}`);

    const formattedFix = formatBlockWithPrefix('  • What to do: ', '    ', step.action_instruction, innerWidth);
    for (const fLine of formattedFix) {
      line(fLine);
    }

    if (idx < steps.length - 1) {
      blank();
    }
  });

  blank();

  // Footer line
  out.push(
    `${colors.cyan}${box.bottomLeft}${box.horizontal.repeat(width - 2)}${box.bottomRight}${colors.reset}`
  );

  return out.join('\n');
}
