import {
  compileVoiceCommand,
  type ParsedCommand,
} from '../compiler/voiceCompiler';
import {
  createBSTFromValues,
  createEmptyBSTState,
  exploreBSTNode,
  insertIntoBST,
  startBSTSearch,
  stepBSTSearch,
  submitBSTPrediction,
  traverseBST,
  type BSTState,
} from '../engine/bst';
import {
  createHistoryTimeline,
  getCurrentState,
  pushTimelineEvent,
  redoTimeline,
  restartTimeline,
  undoTimeline,
  type HistoryTimeline,
} from '../engine/history';
import {
  createEmptyLinkedListState,
  createLinkedListFromValues,
  deleteLinkedListNode,
  exploreLinkedListPointer,
  insertLinkedListNode,
  traverseLinkedList,
  type LinkedListState,
} from '../engine/linkedList';
import {
  createEmptySortingState,
  createSortingArray,
  startSorting,
  stepSorting,
  submitSortingPrediction,
  type SortingState,
} from '../engine/sorting';
import type {
  AudioCueDescriptor,
  ExecutionEvent,
  LabType,
  VoiceState,
} from '../types/runtime';

export interface PendingConfirmation {
  command: ParsedCommand;
  prompt: string;
}

export interface LabRuntimeState {
  activeLab: LabType;
  labJustOpened: boolean;
  voiceState: VoiceState;
  bstTimeline: HistoryTimeline<BSTState>;
  sortingTimeline: HistoryTimeline<SortingState>;
  linkedListTimeline: HistoryTimeline<LinkedListState>;
  pendingConfirmation: PendingConfirmation | null;
  lastFeedback: string;
  lastCue: AudioCueDescriptor | null;
  consecutiveFailures: number;
  lastTranscript: string;
  lastInterpretedCommand: string;
}

export interface DispatchOutcome {
  state: LabRuntimeState;
  spoken: string;
  cue: AudioCueDescriptor | null;
  shouldPauseSpeechOnly?: boolean;
  suggestKeyboardFallback?: boolean;
}

export function createInitialRuntimeState(): LabRuntimeState {
  return {
    activeLab: 'bst',
    labJustOpened: true,
    voiceState: 'Idle',
    bstTimeline: createHistoryTimeline(createEmptyBSTState()),
    sortingTimeline: createHistoryTimeline(createEmptySortingState()),
    linkedListTimeline: createHistoryTimeline(createEmptyLinkedListState()),
    pendingConfirmation: null,
    lastFeedback:
      'Welcome to SPARSHA. Binary search tree laboratory is ready. Say "Create a tree with 50, 30, 70" or press Space to speak.',
    lastCue: null,
    consecutiveFailures: 0,
    lastTranscript: '',
    lastInterpretedCommand: '',
  };
}

function formatListWithAnd(nums: number[]): string {
  if (nums.length === 0) return '';
  if (nums.length === 1) return `${nums[0]}`;
  if (nums.length === 2) return `${nums[0]} and ${nums[1]}`;
  return `${nums.slice(0, -1).join(', ')}, and ${nums[nums.length - 1]}`;
}

export function getActiveEvents(state: LabRuntimeState): ExecutionEvent<unknown>[] {
  if (state.activeLab === 'bst') return state.bstTimeline.events;
  if (state.activeLab === 'sorting') return state.sortingTimeline.events;
  return state.linkedListTimeline.events;
}

export function getActiveCursor(state: LabRuntimeState): number {
  if (state.activeLab === 'bst') return state.bstTimeline.cursor;
  if (state.activeLab === 'sorting') return state.sortingTimeline.cursor;
  return state.linkedListTimeline.cursor;
}

function executeConfirmedCommand(
  state: LabRuntimeState,
  cmd: ParsedCommand
): DispatchOutcome {
  if (cmd.kind === 'BST_CREATE') {
    const current = getCurrentState(state.bstTimeline);
    const res = createBSTFromValues(current, cmd.values);
    const pushed = pushTimelineEvent(state.bstTimeline, res.event);
    return {
      state: {
        ...state,
        activeLab: 'bst',
        labJustOpened: false,
        voiceState: 'Feedback',
        bstTimeline: pushed.timeline,
        pendingConfirmation: null,
        lastFeedback: pushed.event.spokenExplanation,
        lastCue: pushed.event.audioCue,
        consecutiveFailures: 0,
      },
      spoken: pushed.event.spokenExplanation,
      cue: pushed.event.audioCue,
    };
  }

  if (cmd.kind === 'SORT_CREATE') {
    const current = getCurrentState(state.sortingTimeline);
    const res = createSortingArray(current, cmd.values);
    const pushed = pushTimelineEvent(state.sortingTimeline, res.event);
    return {
      state: {
        ...state,
        activeLab: 'sorting',
        labJustOpened: false,
        voiceState: 'Feedback',
        sortingTimeline: pushed.timeline,
        pendingConfirmation: null,
        lastFeedback: pushed.event.spokenExplanation,
        lastCue: pushed.event.audioCue,
        consecutiveFailures: 0,
      },
      spoken: pushed.event.spokenExplanation,
      cue: pushed.event.audioCue,
    };
  }

  if (cmd.kind === 'LIST_CREATE') {
    const current = getCurrentState(state.linkedListTimeline);
    const res = createLinkedListFromValues(current, cmd.values);
    const pushed = pushTimelineEvent(state.linkedListTimeline, res.event);
    return {
      state: {
        ...state,
        activeLab: 'linked-list',
        labJustOpened: false,
        voiceState: 'Feedback',
        linkedListTimeline: pushed.timeline,
        pendingConfirmation: null,
        lastFeedback: pushed.event.spokenExplanation,
        lastCue: pushed.event.audioCue,
        consecutiveFailures: 0,
      },
      spoken: pushed.event.spokenExplanation,
      cue: pushed.event.audioCue,
    };
  }

  return {
    state: {
      ...state,
      pendingConfirmation: null,
      voiceState: 'Feedback',
    },
    spoken: 'Nothing pending to confirm.',
    cue: { type: 'invalid', description: 'Warning tone: nothing pending.' },
  };
}

export function dispatchRuntimeCommand(
  state: LabRuntimeState,
  rawText: string
): DispatchOutcome {
  const bstCurrent = getCurrentState(state.bstTimeline);
  const sortCurrent = getCurrentState(state.sortingTimeline);
  const listCurrent = getCurrentState(state.linkedListTimeline);

  const cmd = compileVoiceCommand(rawText, {
    activeLab: state.activeLab,
    awaitingConfirmation: state.pendingConfirmation !== null,
    awaitingBstPrediction:
      state.activeLab === 'bst' && bstCurrent.searchSession?.status === 'awaiting_prediction',
    awaitingSortPrediction:
      state.activeLab === 'sorting' && sortCurrent.phase === 'awaiting_prediction',
    labJustOpened: state.labJustOpened,
  });

  const baseState: LabRuntimeState = {
    ...state,
    lastTranscript: rawText,
    lastInterpretedCommand: cmd.kind,
  };

  switch (cmd.kind) {
    case 'PAUSE': {
      return {
        state: { ...baseState, voiceState: 'Idle' },
        spoken: 'Speech paused.',
        cue: null,
        shouldPauseSpeechOnly: true,
      };
    }

    case 'REPEAT': {
      return {
        state: { ...baseState, voiceState: 'Feedback', consecutiveFailures: 0 },
        spoken: state.lastFeedback,
        cue: state.lastCue,
      };
    }

    case 'HELP': {
      const helpText =
        state.activeLab === 'bst'
          ? 'Supported tree commands: Create a tree with numbers, Insert number, Search for number one step at a time, Smaller or Greater, Left child, Right child, Parent, Inorder traversal, Undo, Redo, Repeat, and Restart.'
          : state.activeLab === 'sorting'
            ? 'Supported sorting commands: Array lo numbers pettu, Bubble sort step by step, Insertion sort step by step, Swap or No swap, Next step, Undo, Redo, and Restart.'
            : 'Supported linked list commands: Create list with numbers, Insert number at head or tail, Delete number, Next node, Head, Tail, Traverse list, Undo, Redo, and Restart.';
      const cue: AudioCueDescriptor = {
        type: 'confirm',
        description: 'Confirmation tone: help instructions.',
      };
      return {
        state: {
          ...baseState,
          voiceState: 'Feedback',
          lastFeedback: helpText,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken: helpText,
        cue,
      };
    }

    case 'CONFIRM': {
      if (!state.pendingConfirmation) {
        const msg = 'There is no pending command to confirm.';
        const cue: AudioCueDescriptor = { type: 'invalid', description: 'Warning tone: nothing to confirm.' };
        return {
          state: { ...baseState, voiceState: 'Feedback', lastFeedback: msg, lastCue: cue },
          spoken: msg,
          cue,
        };
      }
      return executeConfirmedCommand(baseState, state.pendingConfirmation.command);
    }

    case 'CANCEL': {
      if (!state.pendingConfirmation) {
        const msg = 'Cancelled.';
        return {
          state: { ...baseState, voiceState: 'Idle', lastFeedback: msg },
          spoken: msg,
          cue: null,
        };
      }
      const msg = 'Cancelled pending operation. No changes were made.';
      const cue: AudioCueDescriptor = { type: 'step', description: 'Step tone: operation cancelled.' };
      return {
        state: {
          ...baseState,
          pendingConfirmation: null,
          voiceState: 'Feedback',
          lastFeedback: msg,
          lastCue: cue,
        },
        spoken: msg,
        cue,
      };
    }

    case 'OPEN_LAB': {
      const msg =
        cmd.lab === 'bst'
          ? 'Binary search tree laboratory opened. Tell me the values.'
          : cmd.lab === 'sorting'
            ? 'Sorting laboratory opened. Tell me the array values.'
            : 'Linked list laboratory opened. Tell me the list values.';
      const cue: AudioCueDescriptor = {
        type: 'confirm',
        description: `Confirmation tone: ${cmd.lab} laboratory opened.`,
      };
      return {
        state: {
          ...baseState,
          activeLab: cmd.lab,
          labJustOpened: true,
          pendingConfirmation: null,
          voiceState: 'Feedback',
          lastFeedback: msg,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken: msg,
        cue,
      };
    }

    case 'UNDO': {
      if (state.activeLab === 'bst') {
        const res = undoTimeline(state.bstTimeline);
        if (!res.undoneEvent) {
          const msg = 'Nothing to undo in the binary search tree laboratory.';
          const cue: AudioCueDescriptor = { type: 'invalid', description: 'Warning tone: cannot undo.' };
          return {
            state: { ...baseState, voiceState: 'Feedback', lastFeedback: msg, lastCue: cue },
            spoken: msg,
            cue,
          };
        }
        const msg = `Undid step ${res.undoneEvent.stepNumber}: ${res.undoneEvent.operationType.toLowerCase().replace(/_/g, ' ')}.`;
        const cue: AudioCueDescriptor = { type: 'step', description: 'Step tone: undid previous operation.' };
        return {
          state: {
            ...baseState,
            bstTimeline: res.timeline,
            voiceState: 'Feedback',
            lastFeedback: msg,
            lastCue: cue,
            consecutiveFailures: 0,
          },
          spoken: msg,
          cue,
        };
      }
      if (state.activeLab === 'sorting') {
        const res = undoTimeline(state.sortingTimeline);
        if (!res.undoneEvent) {
          const msg = 'Nothing to undo in the sorting laboratory.';
          const cue: AudioCueDescriptor = { type: 'invalid', description: 'Warning tone: cannot undo.' };
          return {
            state: { ...baseState, voiceState: 'Feedback', lastFeedback: msg, lastCue: cue },
            spoken: msg,
            cue,
          };
        }
        const msg = `Undid step ${res.undoneEvent.stepNumber}.`;
        const cue: AudioCueDescriptor = { type: 'step', description: 'Step tone: undid previous step.' };
        return {
          state: {
            ...baseState,
            sortingTimeline: res.timeline,
            voiceState: 'Feedback',
            lastFeedback: msg,
            lastCue: cue,
            consecutiveFailures: 0,
          },
          spoken: msg,
          cue,
        };
      }
      const res = undoTimeline(state.linkedListTimeline);
      if (!res.undoneEvent) {
        const msg = 'Nothing to undo in the linked list laboratory.';
        const cue: AudioCueDescriptor = { type: 'invalid', description: 'Warning tone: cannot undo.' };
        return {
          state: { ...baseState, voiceState: 'Feedback', lastFeedback: msg, lastCue: cue },
          spoken: msg,
          cue,
        };
      }
      const msg = `Undid step ${res.undoneEvent.stepNumber}.`;
      const cue: AudioCueDescriptor = { type: 'step', description: 'Step tone: undid previous step.' };
      return {
        state: {
          ...baseState,
          linkedListTimeline: res.timeline,
          voiceState: 'Feedback',
          lastFeedback: msg,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken: msg,
        cue,
      };
    }

    case 'REDO': {
      if (state.activeLab === 'bst') {
        const res = redoTimeline(state.bstTimeline);
        if (!res.redoneEvent) {
          const msg = 'Nothing to redo.';
          const cue: AudioCueDescriptor = { type: 'invalid', description: 'Warning tone: cannot redo.' };
          return {
            state: { ...baseState, voiceState: 'Feedback', lastFeedback: msg, lastCue: cue },
            spoken: msg,
            cue,
          };
        }
        return {
          state: {
            ...baseState,
            bstTimeline: res.timeline,
            voiceState: 'Feedback',
            lastFeedback: res.redoneEvent.spokenExplanation,
            lastCue: res.redoneEvent.audioCue,
            consecutiveFailures: 0,
          },
          spoken: res.redoneEvent.spokenExplanation,
          cue: res.redoneEvent.audioCue,
        };
      }
      if (state.activeLab === 'sorting') {
        const res = redoTimeline(state.sortingTimeline);
        if (!res.redoneEvent) {
          const msg = 'Nothing to redo.';
          const cue: AudioCueDescriptor = { type: 'invalid', description: 'Warning tone: cannot redo.' };
          return {
            state: { ...baseState, voiceState: 'Feedback', lastFeedback: msg, lastCue: cue },
            spoken: msg,
            cue,
          };
        }
        return {
          state: {
            ...baseState,
            sortingTimeline: res.timeline,
            voiceState: 'Feedback',
            lastFeedback: res.redoneEvent.spokenExplanation,
            lastCue: res.redoneEvent.audioCue,
            consecutiveFailures: 0,
          },
          spoken: res.redoneEvent.spokenExplanation,
          cue: res.redoneEvent.audioCue,
        };
      }
      const res = redoTimeline(state.linkedListTimeline);
      if (!res.redoneEvent) {
        const msg = 'Nothing to redo.';
        const cue: AudioCueDescriptor = { type: 'invalid', description: 'Warning tone: cannot redo.' };
        return {
          state: { ...baseState, voiceState: 'Feedback', lastFeedback: msg, lastCue: cue },
          spoken: msg,
          cue,
        };
      }
      return {
        state: {
          ...baseState,
          linkedListTimeline: res.timeline,
          voiceState: 'Feedback',
          lastFeedback: res.redoneEvent.spokenExplanation,
          lastCue: res.redoneEvent.audioCue,
          consecutiveFailures: 0,
        },
        spoken: res.redoneEvent.spokenExplanation,
        cue: res.redoneEvent.audioCue,
      };
    }

    case 'RESTART': {
      const msg = 'Laboratory restarted to initial empty state.';
      const cue: AudioCueDescriptor = { type: 'confirm', description: 'Confirmation tone: laboratory restarted.' };
      if (state.activeLab === 'bst') {
        return {
          state: {
            ...baseState,
            bstTimeline: restartTimeline(state.bstTimeline),
            pendingConfirmation: null,
            voiceState: 'Feedback',
            lastFeedback: msg,
            lastCue: cue,
            consecutiveFailures: 0,
          },
          spoken: msg,
          cue,
        };
      }
      if (state.activeLab === 'sorting') {
        return {
          state: {
            ...baseState,
            sortingTimeline: restartTimeline(state.sortingTimeline),
            pendingConfirmation: null,
            voiceState: 'Feedback',
            lastFeedback: msg,
            lastCue: cue,
            consecutiveFailures: 0,
          },
          spoken: msg,
          cue,
        };
      }
      return {
        state: {
          ...baseState,
          linkedListTimeline: restartTimeline(state.linkedListTimeline),
          pendingConfirmation: null,
          voiceState: 'Feedback',
          lastFeedback: msg,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken: msg,
        cue,
      };
    }

    case 'BST_CREATE': {
      const prompt = `I heard ${cmd.values.length} values: ${formatListWithAnd(cmd.values)}. Confirm?`;
      const cue: AudioCueDescriptor = {
        type: 'step',
        description: 'Confirmation requested before creating tree.',
      };
      return {
        state: {
          ...baseState,
          activeLab: 'bst',
          voiceState: 'Confirmation',
          pendingConfirmation: { command: cmd, prompt },
          lastFeedback: prompt,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken: prompt,
        cue,
      };
    }

    case 'BST_INSERT': {
      const res = insertIntoBST(bstCurrent, cmd.value);
      const pushed = pushTimelineEvent(state.bstTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'bst',
          labJustOpened: false,
          bstTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'BST_SEARCH': {
      const res = startBSTSearch(bstCurrent, cmd.target, cmd.stepByStep);
      const pushed = pushTimelineEvent(state.bstTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'bst',
          labJustOpened: false,
          bstTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'PREDICT_BST': {
      const res = submitBSTPrediction(bstCurrent, cmd.prediction);
      const pushed = pushTimelineEvent(state.bstTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'bst',
          bstTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'NEXT_STEP': {
      if (state.activeLab === 'bst') {
        const res = stepBSTSearch(bstCurrent);
        const pushed = pushTimelineEvent(state.bstTimeline, res.event);
        return {
          state: {
            ...baseState,
            bstTimeline: pushed.timeline,
            voiceState: 'Feedback',
            lastFeedback: pushed.event.spokenExplanation,
            lastCue: pushed.event.audioCue,
            consecutiveFailures: 0,
          },
          spoken: pushed.event.spokenExplanation,
          cue: pushed.event.audioCue,
        };
      }
      if (state.activeLab === 'sorting') {
        const res = stepSorting(sortCurrent);
        const pushed = pushTimelineEvent(state.sortingTimeline, res.event);
        return {
          state: {
            ...baseState,
            sortingTimeline: pushed.timeline,
            voiceState: 'Feedback',
            lastFeedback: pushed.event.spokenExplanation,
            lastCue: pushed.event.audioCue,
            consecutiveFailures: 0,
          },
          spoken: pushed.event.spokenExplanation,
          cue: pushed.event.audioCue,
        };
      }
      const res = exploreLinkedListPointer(listCurrent, 'next');
      const pushed = pushTimelineEvent(state.linkedListTimeline, res.event);
      return {
        state: {
          ...baseState,
          linkedListTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'EXPLORE_BST': {
      const res = exploreBSTNode(bstCurrent, cmd.direction);
      const pushed = pushTimelineEvent(state.bstTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'bst',
          bstTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'EXPLORE_CURRENT': {
      if (state.activeLab === 'bst') {
        const res = exploreBSTNode(bstCurrent, 'current');
        const pushed = pushTimelineEvent(state.bstTimeline, res.event);
        return {
          state: {
            ...baseState,
            bstTimeline: pushed.timeline,
            voiceState: 'Feedback',
            lastFeedback: pushed.event.spokenExplanation,
            lastCue: pushed.event.audioCue,
            consecutiveFailures: 0,
          },
          spoken: pushed.event.spokenExplanation,
          cue: pushed.event.audioCue,
        };
      }
      if (state.activeLab === 'linked-list') {
        const res = exploreLinkedListPointer(listCurrent, 'current');
        const pushed = pushTimelineEvent(state.linkedListTimeline, res.event);
        return {
          state: {
            ...baseState,
            linkedListTimeline: pushed.timeline,
            voiceState: 'Feedback',
            lastFeedback: pushed.event.spokenExplanation,
            lastCue: pushed.event.audioCue,
            consecutiveFailures: 0,
          },
          spoken: pushed.event.spokenExplanation,
          cue: pushed.event.audioCue,
        };
      }
      const msg =
        sortCurrent.array.length === 0
          ? 'The sorting array is empty.'
          : `Current array: ${sortCurrent.array.join(', ')}. Comparisons: ${sortCurrent.comparisons}. Swaps: ${sortCurrent.swaps}.`;
      const cue: AudioCueDescriptor = { type: 'step', description: 'Current sorting state.' };
      return {
        state: {
          ...baseState,
          voiceState: 'Feedback',
          lastFeedback: msg,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken: msg,
        cue,
      };
    }

    case 'BST_TRAVERSE': {
      const res = traverseBST(bstCurrent, cmd.order);
      const pushed = pushTimelineEvent(state.bstTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'bst',
          bstTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'SORT_CREATE': {
      const prompt = `I heard ${cmd.values.length} array values: ${formatListWithAnd(cmd.values)}. Confirm?`;
      const cue: AudioCueDescriptor = {
        type: 'step',
        description: 'Confirmation requested before creating array.',
      };
      return {
        state: {
          ...baseState,
          activeLab: 'sorting',
          voiceState: 'Confirmation',
          pendingConfirmation: { command: cmd, prompt },
          lastFeedback: prompt,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken: prompt,
        cue,
      };
    }

    case 'SORT_START': {
      const res = startSorting(sortCurrent, cmd.algorithm, cmd.stepByStep);
      const pushed = pushTimelineEvent(state.sortingTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'sorting',
          labJustOpened: false,
          sortingTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'PREDICT_SORT': {
      const res = submitSortingPrediction(sortCurrent, cmd.prediction);
      const pushed = pushTimelineEvent(state.sortingTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'sorting',
          sortingTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'LIST_CREATE': {
      const prompt = `I heard ${cmd.values.length} list values: ${formatListWithAnd(cmd.values)}. Confirm?`;
      const cue: AudioCueDescriptor = {
        type: 'step',
        description: 'Confirmation requested before creating linked list.',
      };
      return {
        state: {
          ...baseState,
          activeLab: 'linked-list',
          voiceState: 'Confirmation',
          pendingConfirmation: { command: cmd, prompt },
          lastFeedback: prompt,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken: prompt,
        cue,
      };
    }

    case 'LIST_INSERT': {
      const res = insertLinkedListNode(listCurrent, cmd.value, cmd.position);
      const pushed = pushTimelineEvent(state.linkedListTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'linked-list',
          labJustOpened: false,
          linkedListTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'LIST_DELETE': {
      const res = deleteLinkedListNode(listCurrent, cmd.value);
      const pushed = pushTimelineEvent(state.linkedListTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'linked-list',
          linkedListTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'LIST_TRAVERSE': {
      const res = traverseLinkedList(listCurrent);
      const pushed = pushTimelineEvent(state.linkedListTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'linked-list',
          linkedListTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'LIST_EXPLORE': {
      const res = exploreLinkedListPointer(listCurrent, cmd.target);
      const pushed = pushTimelineEvent(state.linkedListTimeline, res.event);
      return {
        state: {
          ...baseState,
          activeLab: 'linked-list',
          linkedListTimeline: pushed.timeline,
          voiceState: 'Feedback',
          lastFeedback: pushed.event.spokenExplanation,
          lastCue: pushed.event.audioCue,
          consecutiveFailures: 0,
        },
        spoken: pushed.event.spokenExplanation,
        cue: pushed.event.audioCue,
      };
    }

    case 'AMBIGUOUS_NUMBER': {
      const failures = state.consecutiveFailures + 1;
      const msg = `${cmd.reason} Please repeat a single clear number, or type it in the command input.`;
      const cue: AudioCueDescriptor = {
        type: 'invalid',
        description: 'Warning tone: ambiguous number.',
      };
      return {
        state: {
          ...baseState,
          voiceState: 'Clarification',
          lastFeedback: msg,
          lastCue: cue,
          consecutiveFailures: failures,
        },
        spoken: msg,
        cue,
        suggestKeyboardFallback: failures >= 2,
      };
    }

    case 'UNSUPPORTED': {
      const failures = state.consecutiveFailures + 1;
      const fallbackNote =
        failures >= 2
          ? ' Keyboard command input has been focused for direct typing or Wispr Flow dictation.'
          : '';
      const msg = `${cmd.reason}${fallbackNote}`;
      const cue: AudioCueDescriptor = {
        type: 'invalid',
        description: 'Warning tone: unsupported command.',
      };
      return {
        state: {
          ...baseState,
          voiceState: 'Clarification',
          lastFeedback: msg,
          lastCue: cue,
          consecutiveFailures: failures,
        },
        spoken: msg,
        cue,
        suggestKeyboardFallback: failures >= 2,
      };
    }
  }
}
