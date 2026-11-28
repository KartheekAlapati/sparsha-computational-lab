import type { LabType } from '../types/runtime';
import type { SortingAlgorithm } from '../engine/sorting';
import { normalizeTeluguDigits, parseSpokenNumbers } from './numberParser';

export interface CompilerContext {
  activeLab: LabType;
  awaitingConfirmation: boolean;
  awaitingBstPrediction: boolean;
  awaitingSortPrediction: boolean;
  labJustOpened?: boolean;
}

export type ParsedCommand =
  | { kind: 'OPEN_LAB'; lab: LabType }
  | { kind: 'CONFIRM' }
  | { kind: 'CANCEL' }
  | { kind: 'UNDO' }
  | { kind: 'REDO' }
  | { kind: 'RESTART' }
  | { kind: 'REPEAT' }
  | { kind: 'PAUSE' }
  | { kind: 'NEXT_STEP' }
  | { kind: 'HELP' }
  | { kind: 'EXPLORE_CURRENT' }
  // BST
  | { kind: 'BST_CREATE'; values: number[]; requiresConfirmation: boolean }
  | { kind: 'BST_INSERT'; value: number }
  | { kind: 'BST_SEARCH'; target: number; stepByStep: boolean }
  | { kind: 'PREDICT_BST'; prediction: 'smaller' | 'greater' }
  | { kind: 'EXPLORE_BST'; direction: 'left' | 'right' | 'parent' | 'root' }
  | { kind: 'BST_TRAVERSE'; order: 'inorder' | 'preorder' | 'postorder' }
  // Sorting
  | { kind: 'SORT_CREATE'; values: number[]; requiresConfirmation: boolean }
  | { kind: 'SORT_START'; algorithm: SortingAlgorithm; stepByStep: boolean }
  | { kind: 'PREDICT_SORT'; prediction: 'swap' | 'no_swap' }
  // Linked List
  | { kind: 'LIST_CREATE'; values: number[]; requiresConfirmation: boolean }
  | { kind: 'LIST_INSERT'; value: number; position: 'head' | 'tail' }
  | { kind: 'LIST_DELETE'; value: number }
  | { kind: 'LIST_TRAVERSE' }
  | { kind: 'LIST_EXPLORE'; target: 'next' | 'head' | 'tail' }
  // Error / Clarification
  | { kind: 'AMBIGUOUS_NUMBER'; raw: string; candidates: number[]; reason: string }
  | { kind: 'UNSUPPORTED'; raw: string; reason: string };

export function normalizeCommandText(raw: string): string {
  return normalizeTeluguDigits(raw)
    .trim()
    .toLowerCase()
    .replace(/[“”"']/g, '')
    .replace(/\s+/g, ' ');
}

function includesAny(text: string, phrases: string[]): boolean {
  return phrases.some((p) => {
    if (/^[a-z0-9\s'-]+$/i.test(p)) {
      const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
    }
    return text.includes(p);
  });
}

export function compileVoiceCommand(
  rawText: string,
  ctx: CompilerContext
): ParsedCommand {
  const text = normalizeCommandText(rawText);
  if (!text) {
    return { kind: 'UNSUPPORTED', raw: rawText, reason: 'Empty command received.' };
  }

  // 1. Confirmation / Cancellation (highest priority when awaiting confirmation)
  if (
    includesAny(text, ['confirm', 'yes', 'avunu', 'sare', 'అవును', 'సరే', 'ok execute', 'proceed'])
  ) {
    return { kind: 'CONFIRM' };
  }
  if (
    includesAny(text, ['cancel', 'no', 'vaddu', 'వద్దు', 'abort', 'stop that']) &&
    !text.includes('no swap') &&
    !text.includes('not swap')
  ) {
    return { kind: 'CANCEL' };
  }

  // 2. Global transport & audio commands
  if (
    includesAny(text, [
      'undo',
      'oka step venakki',
      'venakki vellu',
      'venakki',
      'వెనక్కి',
      'step back',
      'go back',
    ])
  ) {
    return { kind: 'UNDO' };
  }
  if (includesAny(text, ['redo', 'munduku vellu', 'ముందుకు వెళ్ళు'])) {
    return { kind: 'REDO' };
  }
  if (includesAny(text, ['repeat cheyyi', 'repeat', 'malli cheppu', 'మళ్ళీ చెప్పు', 'say again'])) {
    return { kind: 'REPEAT' };
  }
  if (includesAny(text, ['pause', 'aapu', 'ఆపు', 'stop speaking', 'be quiet', 'mute speech'])) {
    return { kind: 'PAUSE' };
  }
  if (includesAny(text, ['restart', 'reset lab', 'start over', 'clear lab'])) {
    return { kind: 'RESTART' };
  }
  if (includesAny(text, ['help', 'supported commands', 'what can i say', 'sahayam'])) {
    return { kind: 'HELP' };
  }

  // 3. Laboratory switching
  if (
    includesAny(text, ['open tree', 'tree lab', 'tree laboratory', 'binary search tree', 'bst lab'])
  ) {
    return { kind: 'OPEN_LAB', lab: 'bst' };
  }
  if (includesAny(text, ['open sort', 'sorting lab', 'sorting laboratory'])) {
    return { kind: 'OPEN_LAB', lab: 'sorting' };
  }
  if (includesAny(text, ['open linked list', 'linked list lab', 'linked list laboratory', 'list lab'])) {
    return { kind: 'OPEN_LAB', lab: 'linked-list' };
  }

  // 4. Step-by-step predictions (context-aware)
  if (
    includesAny(text, ['smaller', 'chinnadi', 'చిన్నది', 'less than', 'lesser']) ||
    (ctx.awaitingBstPrediction && text === 'less')
  ) {
    return { kind: 'PREDICT_BST', prediction: 'smaller' };
  }
  if (
    includesAny(text, ['greater', 'peddadi', 'పెద్దది', 'larger', 'bigger', 'more than'])
  ) {
    return { kind: 'PREDICT_BST', prediction: 'greater' };
  }

  if (
    includesAny(text, ['no swap', 'dont swap', "don't swap", 'do not swap', 'not swap', 'stay', 'maroddu'])
  ) {
    return { kind: 'PREDICT_SORT', prediction: 'no_swap' };
  }
  if (includesAny(text, ['swap', 'marcheyyi', 'shift left', 'shift'])) {
    return { kind: 'PREDICT_SORT', prediction: 'swap' };
  }

  if (includesAny(text, ['next step', 'step forward', 'advance']) || text === 'next') {
    if (ctx.activeLab === 'linked-list' && text === 'next') {
      return { kind: 'LIST_EXPLORE', target: 'next' };
    }
    return { kind: 'NEXT_STEP' };
  }

  // 5. Current position
  if (
    includesAny(text, ['current position', 'where am i', 'current node', 'ekkada unnanu'])
  ) {
    return { kind: 'EXPLORE_CURRENT' };
  }

  // 6. Number parsing for value-bearing commands
  const parsedNums = parseSpokenNumbers(text);
  if (parsedNums.status === 'ambiguous' && parsedNums.ambiguousCandidates) {
    return {
      kind: 'AMBIGUOUS_NUMBER',
      raw: rawText,
      candidates: parsedNums.ambiguousCandidates,
      reason: parsedNums.reason ?? 'Ambiguous numbers detected.',
    };
  }

  // 7. Lab-specific commands
  // --- Sorting commands ---
  if (
    includesAny(text, ['array lo', 'create array', 'set array', 'sorting array']) ||
    (ctx.activeLab === 'sorting' && includesAny(text, ['create', 'pettu', 'values']) && parsedNums.values.length > 0)
  ) {
    if (parsedNums.values.length === 0) {
      return { kind: 'UNSUPPORTED', raw: rawText, reason: 'No numbers found for the array.' };
    }
    return { kind: 'SORT_CREATE', values: parsedNums.values, requiresConfirmation: true };
  }

  if (includesAny(text, ['bubble sort', 'bubble'])) {
    const stepByStep = includesAny(text, ['step', 'one step', 'predict', 'slow']);
    return { kind: 'SORT_START', algorithm: 'bubble', stepByStep };
  }
  if (includesAny(text, ['insertion sort', 'insertion'])) {
    const stepByStep = includesAny(text, ['step', 'one step', 'predict', 'slow']);
    return { kind: 'SORT_START', algorithm: 'insertion', stepByStep };
  }

  // --- Linked List commands ---
  if (
    includesAny(text, ['create list', 'create linked list', 'linked list with', 'list lo']) &&
    !includesAny(text, ['insert', 'delete', 'remove', 'add'])
  ) {
    if (parsedNums.values.length === 0) {
      return { kind: 'UNSUPPORTED', raw: rawText, reason: 'No values found to create the linked list.' };
    }
    return { kind: 'LIST_CREATE', values: parsedNums.values, requiresConfirmation: true };
  }

  if (
    ctx.activeLab === 'linked-list' &&
    includesAny(text, ['delete', 'remove', 'teeseyyi', 'తొలగించు'])
  ) {
    if (parsedNums.values.length !== 1) {
      return {
        kind: 'AMBIGUOUS_NUMBER',
        raw: rawText,
        candidates: parsedNums.values,
        reason: 'Please specify a single number to delete.',
      };
    }
    return { kind: 'LIST_DELETE', value: parsedNums.values[0] };
  }

  if (
    ctx.activeLab === 'linked-list' &&
    includesAny(text, ['insert', 'add', 'pettu'])
  ) {
    if (parsedNums.values.length !== 1) {
      return {
        kind: 'AMBIGUOUS_NUMBER',
        raw: rawText,
        candidates: parsedNums.values,
        reason: 'Please specify a single number to insert into the linked list.',
      };
    }
    const position = includesAny(text, ['head', 'front', 'start', 'beginning']) ? 'head' : 'tail';
    return { kind: 'LIST_INSERT', value: parsedNums.values[0], position };
  }

  if (ctx.activeLab === 'linked-list') {
    if (includesAny(text, ['traverse', 'show list', 'read list'])) {
      return { kind: 'LIST_TRAVERSE' };
    }
    if (includesAny(text, ['next node', 'next pointer', 'follow next', 'move next'])) {
      return { kind: 'LIST_EXPLORE', target: 'next' };
    }
    if (includesAny(text, ['head'])) {
      return { kind: 'LIST_EXPLORE', target: 'head' };
    }
    if (includesAny(text, ['tail'])) {
      return { kind: 'LIST_EXPLORE', target: 'tail' };
    }
  }

  // --- BST commands ---
  if (
    includesAny(text, ['create a tree', 'create tree', 'build tree', 'tree with']) ||
    (ctx.activeLab === 'bst' && ctx.labJustOpened && parsedNums.values.length >= 2)
  ) {
    if (parsedNums.values.length === 0) {
      return { kind: 'UNSUPPORTED', raw: rawText, reason: 'No numbers found to create the tree.' };
    }
    return { kind: 'BST_CREATE', values: parsedNums.values, requiresConfirmation: true };
  }

  if (includesAny(text, ['search', 'find', 'vetuku', 'వెతుకు'])) {
    const stepByStep = includesAny(text, ['one step', 'step by step', 'step-by-step', 'oka step']);
    const cleanedForTarget = text
      .replace(/\bone step at a time\b/g, ' ')
      .replace(/\bstep by step\b/g, ' ')
      .replace(/\bstep-by-step\b/g, ' ')
      .replace(/\boka step\b/g, ' ');
    const targetNums = parseSpokenNumbers(cleanedForTarget);
    if (targetNums.status === 'ambiguous' && targetNums.ambiguousCandidates) {
      return {
        kind: 'AMBIGUOUS_NUMBER',
        raw: rawText,
        candidates: targetNums.ambiguousCandidates,
        reason: targetNums.reason ?? 'Ambiguous numbers detected.',
      };
    }
    if (targetNums.values.length !== 1) {
      return {
        kind: 'AMBIGUOUS_NUMBER',
        raw: rawText,
        candidates: targetNums.values,
        reason: 'Please specify a single target number to search for.',
      };
    }
    return { kind: 'BST_SEARCH', target: targetNums.values[0], stepByStep };
  }

  if (includesAny(text, ['insert', 'add', 'pettu', 'చేర్చు'])) {
    if (parsedNums.values.length !== 1) {
      return {
        kind: 'AMBIGUOUS_NUMBER',
        raw: rawText,
        candidates: parsedNums.values,
        reason: 'Please specify a single number to insert.',
      };
    }
    return { kind: 'BST_INSERT', value: parsedNums.values[0] };
  }

  if (includesAny(text, ['inorder', 'in-order', 'in order'])) {
    return { kind: 'BST_TRAVERSE', order: 'inorder' };
  }
  if (includesAny(text, ['preorder', 'pre-order', 'pre order'])) {
    return { kind: 'BST_TRAVERSE', order: 'preorder' };
  }
  if (includesAny(text, ['postorder', 'post-order', 'post order'])) {
    return { kind: 'BST_TRAVERSE', order: 'postorder' };
  }

  if (includesAny(text, ['left side', 'left child', 'go left', 'move left', 'edama']) || text === 'left') {
    return { kind: 'EXPLORE_BST', direction: 'left' };
  }
  if (includesAny(text, ['right side', 'right child', 'go right', 'move right', 'kudi']) || text === 'right') {
    return { kind: 'EXPLORE_BST', direction: 'right' };
  }
  if (includesAny(text, ['parent', 'go up', 'move up', 'pai'])) {
    return { kind: 'EXPLORE_BST', direction: 'parent' };
  }
  if (includesAny(text, ['root', 'go to root'])) {
    return { kind: 'EXPLORE_BST', direction: 'root' };
  }

  return {
    kind: 'UNSUPPORTED',
    raw: rawText,
    reason: `I did not recognize the command "${rawText}". Say "help" to hear supported commands.`,
  };
}
