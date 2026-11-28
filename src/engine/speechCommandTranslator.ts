/**
 * =============================================================================
 * MODULE: Speech-to-CLI Command Translator for Tripane Terminal
 * SPECIFICATION: AE.VOICE.CLI_TRANSLATOR.V1
 *
 * Translates natural spoken phrases and phonetic sequences into deterministic
 * Tripane terminal command-line inputs, specialized for:
 *   - 'solve' operations (hash targets, numeric primes, inverse prime triggers)
 *   - 'github' operations (owner/repo formatting, spoken slash/dot normalization)
 *   - Routing across Tripane panes ('codex', 'gemini', 'amazonq')
 * =============================================================================
 */

export type TripaneTarget = 'codex' | 'gemini' | 'amazonq';

export type VoiceOperationType =
  | 'solve'
  | 'github'
  | 'vision'
  | 'rubik'
  | 'sparsebundle'
  | 'status'
  | 'clear'
  | 'help'
  | 'settings'
  | 'general';

export interface TranslatedVoiceCommand {
  rawTranscript: string;
  normalizedTranscript: string;
  cliCommand: string;
  operation: VoiceOperationType;
  targetPane?: TripaneTarget;
  args: string[];
  matchedRule: string;
}

const SPOKEN_DIGIT_MAP: Record<string, string> = {
  zero: '0',
  oh: '0',
  one: '1',
  two: '2',
  to: '2',
  too: '2',
  three: '3',
  four: '4',
  for: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  ate: '8',
  nine: '9',
};

const SPOKEN_HEX_LETTER_MAP: Record<string, string> = {
  alpha: 'a',
  bravo: 'b',
  charlie: 'c',
  delta: 'd',
  echo: 'e',
  foxtrot: 'f',
  ay: 'a',
  bee: 'b',
  see: 'c',
  sea: 'c',
  dee: 'd',
  ee: 'e',
  ef: 'f',
};

/**
 * Replaces spoken punctuation words with CLI symbols.
 */
function normalizeSpokenPunctuation(input: string): string {
  return input
    .replace(/\b(forward slash|backslash|slash)\b/gi, '/')
    .replace(/\b(dot|period|point)\b/gi, '.')
    .replace(/\b(dash|hyphen|minus)\b/gi, '-')
    .replace(/\b(underscore|under score)\b/gi, '_')
    .replace(/\b(colon)\b/gi, ':')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s*\.\s*/g, '.')
    .replace(/\s*-\s*/g, '-')
    .replace(/\s*_\s*/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Converts spoken hex / numeric sequences (e.g., "zero x seven four two c" -> "0x742c")
 */
function normalizeSpokenHexOrNumber(argText: string): string {
  if (!argText.trim()) return '';

  // Handle explicit "zero x" / "0 x" / "oh x" prefixes
  let text = argText
    .replace(/\b(zero|oh|0)\s*x\b/gi, '0x')
    .replace(/\bhex\s+/gi, '0x');

  const tokens = text.split(/\s+/);
  const converted: string[] = [];

  for (const rawTok of tokens) {
    const tok = rawTok.toLowerCase();
    if (tok === '0x') {
      converted.push('0x');
      continue;
    }
    if (tok in SPOKEN_DIGIT_MAP) {
      converted.push(SPOKEN_DIGIT_MAP[tok]);
      continue;
    }
    if (tok in SPOKEN_HEX_LETTER_MAP) {
      converted.push(SPOKEN_HEX_LETTER_MAP[tok]);
      continue;
    }
    // Strip trailing punctuation like commas or periods from dictation
    const cleaned = rawTok.replace(/[.,!?]+$/g, '');
    if (cleaned) converted.push(cleaned);
  }

  const joined = converted.join(' ');
  // If tokens start with 0x or are all single hex/digit chunks, collapse spaces
  if (/^0x(\s+[0-9a-f]+)+$/i.test(joined)) {
    return joined.replace(/\s+/g, '').toLowerCase();
  }
  if (/^([0-9a-f]\s+){2,}[0-9a-f]$/i.test(joined)) {
    const collapsed = joined.replace(/\s+/g, '').toLowerCase();
    return /[a-f]/.test(collapsed) ? `0x${collapsed}` : collapsed;
  }
  if (/^(\d+\s+)+$/i.test(`${joined} `) && converted.every((c) => /^\d$/.test(c))) {
    return converted.join('');
  }

  return converted[0] || '';
}

/**
 * Extracts and normalizes GitHub owner/repo from spoken phrasing.
 * Examples:
 *  - "github torvalds slash linux" -> "torvalds/linux"
 *  - "load github repository facebook react" -> "facebook/react"
 *  - "github vercel next.js" -> "vercel/next.js"
 */
function normalizeSpokenGitHubRepo(argText: string): string {
  let cleaned = normalizeSpokenPunctuation(argText)
    .replace(/^(load|open|fetch|clone|sync|ingest|pull|check|search|mount|link)\s+/i, '')
    .replace(/\b(repository|repo|project|dataset|from|for|on|github|git hub|user|org|organization)\b/gi, ' ')
    .replace(/[.,!?]+$/g, '')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  // Already contains owner/repo
  if (cleaned.includes('/')) {
    const firstSlug = cleaned.split(/\s+/)[0];
    return firstSlug.replace(/^\/+|\/+$/g, '').toLowerCase();
  }

  // Two words spoken: "torvalds linux" -> "torvalds/linux"
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`.toLowerCase();
  }

  return parts[0].toLowerCase();
}

/**
 * Main speech-to-CLI translation entry point for the Tripane terminal.
 */
export function translateSpeechToCli(rawTranscript: string): TranslatedVoiceCommand {
  const trimmed = rawTranscript.trim();
  const normalized = normalizeSpokenPunctuation(trimmed);
  let working = normalized;
  let targetPane: TripaneTarget | undefined;

  // 1. Optional voice routing prefix to a specific Tripane terminal
  const panePrefixMatch = working.match(
    /^(?:on\s+|to\s+|in\s+|for\s+|use\s+|run\s+)?(codex|gemini|jules|amazon\s*q|amazon|dispatcher)\b[,:\s]*(.*)$/i
  );
  if (panePrefixMatch && panePrefixMatch[2].trim().length > 0) {
    const paneWord = panePrefixMatch[1].toLowerCase();
    if (paneWord.includes('codex')) targetPane = 'codex';
    else if (paneWord.includes('gemini') || paneWord.includes('jules')) targetPane = 'gemini';
    else targetPane = 'amazonq';
    working = panePrefixMatch[2].trim();
  }

  // Strip polite / filler lead-ins
  working = working
    .replace(/^(?:please\s+|can you\s+|could you\s+|hey\s+|execute\s+|run\s+|type\s+|enter\s+|command\s+)+/i, '')
    .trim();

  const lower = working.toLowerCase();

  // 2. Specialized 'solve' operation matcher
  const solveRegex =
    /^(?:run\s+)?(?:the\s+)?(?:hash\s+inversion\s+|inverse\s+prime\s+|prime\s+)?(?:solve|solver|invert\s+hash|invert\s+prime|compute\s+inverse)\b(?:\s+(?:for|on|hash|target|number|value|prime))?\s*(.*)$/i;
  const solveMatch = working.match(solveRegex);
  if (solveMatch) {
    const rawArg = (solveMatch[1] || '').trim();
    const extractedTarget = normalizeSpokenHexOrNumber(rawArg);
    const cliCommand = extractedTarget ? `solve ${extractedTarget}` : 'solve';
    return {
      rawTranscript: trimmed,
      normalizedTranscript: working,
      cliCommand,
      operation: 'solve',
      targetPane,
      args: extractedTarget ? [extractedTarget] : [],
      matchedRule: extractedTarget ? 'SOLVE_TARGET_TRANSLATED' : 'SOLVE_DEFAULT_HASH',
    };
  }

  // 3. Specialized 'github' operation matcher
  const githubRegex =
    /^(?:(?:load|open|fetch|clone|sync|ingest|link|mount)\s+)?(?:from\s+)?(?:git\s*hub|github)\b\s*(.*)$/i;
  const githubMatch = working.match(githubRegex);
  if (githubMatch) {
    const repoSlug = normalizeSpokenGitHubRepo(githubMatch[1] || '');
    const cliCommand = repoSlug ? `github ${repoSlug}` : 'github torvalds/linux';
    return {
      rawTranscript: trimmed,
      normalizedTranscript: working,
      cliCommand,
      operation: 'github',
      targetPane,
      args: [repoSlug || 'torvalds/linux'],
      matchedRule: repoSlug ? 'GITHUB_REPO_TRANSLATED' : 'GITHUB_DEFAULT_REPO',
    };
  }

  // Alternate natural phrasing for repo cloning without saying "github" explicitly
  const repoCloneMatch = working.match(/^(?:clone|ingest|mount)\s+(?:repo|repository)\s+(.+)$/i);
  if (repoCloneMatch) {
    const repoSlug = normalizeSpokenGitHubRepo(repoCloneMatch[1]);
    if (repoSlug) {
      return {
        rawTranscript: trimmed,
        normalizedTranscript: working,
        cliCommand: `github ${repoSlug}`,
        operation: 'github',
        targetPane,
        args: [repoSlug],
        matchedRule: 'GITHUB_NATURAL_CLONE',
      };
    }
  }

  // 4. Built-in Tripane utility commands
  if (/^(?:vision|vision\s*scan|vision_scan|take\s+screenshot|screenshot|scan\s+screen|capture\s+screen)\b/i.test(lower)) {
    return {
      rawTranscript: trimmed,
      normalizedTranscript: working,
      cliCommand: 'vision_scan',
      operation: 'vision',
      targetPane,
      args: [],
      matchedRule: 'VISION_CAPTURE_SCAN',
    };
  }

  if (/^(?:rubik|rubik's|rubiks|cube|solvent)\b/i.test(lower)) {
    return {
      rawTranscript: trimmed,
      normalizedTranscript: working,
      cliCommand: 'rubik',
      operation: 'rubik',
      targetPane,
      args: [],
      matchedRule: 'RUBIK_SOLVENT_STATUS',
    };
  }

  if (/^(?:sparse\s*bundle|sparsebundle|bands|8mb)\b/i.test(lower)) {
    return {
      rawTranscript: trimmed,
      normalizedTranscript: working,
      cliCommand: 'sparsebundle',
      operation: 'sparsebundle',
      targetPane,
      args: [],
      matchedRule: 'SPARSEBUNDLE_INFO',
    };
  }

  if (/^(?:open\s+)?settings$/i.test(lower)) {
    return {
      rawTranscript: trimmed,
      normalizedTranscript: working,
      cliCommand: '/settings',
      operation: 'settings',
      targetPane,
      args: [],
      matchedRule: 'OPEN_SETTINGS',
    };
  }

  if (/^(?:show\s+)?status$/i.test(lower)) {
    return {
      rawTranscript: trimmed,
      normalizedTranscript: working,
      cliCommand: 'status',
      operation: 'status',
      targetPane,
      args: [],
      matchedRule: 'SYSTEM_STATUS',
    };
  }

  if (/^(?:clear|clear terminal|wipe screen)$/i.test(lower)) {
    return {
      rawTranscript: trimmed,
      normalizedTranscript: working,
      cliCommand: 'clear',
      operation: 'clear',
      targetPane,
      args: [],
      matchedRule: 'CLEAR_TERMINAL',
    };
  }

  if (/^(?:help|commands|show help)$/i.test(lower)) {
    return {
      rawTranscript: trimmed,
      normalizedTranscript: working,
      cliCommand: 'help',
      operation: 'help',
      targetPane,
      args: [],
      matchedRule: 'HELP_LIST',
    };
  }

  // 5. General pass-through CLI / AI prompt
  return {
    rawTranscript: trimmed,
    normalizedTranscript: working,
    cliCommand: working.replace(/[.,!?]+$/g, ''),
    operation: 'general',
    targetPane,
    args: working ? working.split(/\s+/) : [],
    matchedRule: 'GENERAL_PASSTHROUGH',
  };
}
