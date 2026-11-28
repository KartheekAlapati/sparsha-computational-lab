import { describe, expect, it } from 'vitest';
import {
  createEmptySortingState,
  createSortingArray,
  startSorting,
  stepSorting,
  submitSortingPrediction,
} from '../../src/engine/sorting';
import {
  createEmptyLinkedListState,
  createLinkedListFromValues,
  deleteLinkedListNode,
  exploreLinkedListPointer,
  insertLinkedListNode,
  traverseLinkedList,
} from '../../src/engine/linkedList';
import {
  createHistoryTimeline,
  deterministicReplay,
  getCurrentState,
  pushTimelineEvent,
  redoTimeline,
  restartTimeline,
  undoTimeline,
} from '../../src/engine/history';
import { createBSTFromValues, createEmptyBSTState, insertIntoBST } from '../../src/engine/bst';

describe('Sorting Engine', () => {
  it('sorts deterministically with bubble sort and insertion sort', () => {
    const init = createSortingArray(createEmptySortingState(), [5, 2, 4, 1]).state;

    const bubbleDone = startSorting(init, 'bubble', false);
    expect(bubbleDone.state.array).toEqual([1, 2, 4, 5]);
    expect(bubbleDone.state.phase).toBe('sorted');
    expect(bubbleDone.state.comparisons).toBe(6);
    expect(bubbleDone.state.swaps).toBe(5);

    const insertionDone = startSorting(init, 'insertion', false);
    expect(insertionDone.state.array).toEqual([1, 2, 4, 5]);
    expect(insertionDone.state.phase).toBe('sorted');
  });

  it('handles step-by-step predictions and rejects wrong predictions without mutating array', () => {
    const init = createSortingArray(createEmptySortingState(), [5, 2, 4, 1]).state;
    let s = startSorting(init, 'bubble', true).state;
    expect(s.phase).toBe('awaiting_prediction');

    // 5 > 2 -> must swap; predicting no_swap should be rejected
    const wrong = submitSortingPrediction(s, 'no_swap');
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.state.array).toEqual([5, 2, 4, 1]);
    expect(wrong.event.audioCue.type).toBe('invalid');

    // Correct prediction -> swaps 5 and 2
    const right = submitSortingPrediction(s, 'swap');
    expect(right.isCorrect).toBe(true);
    expect(right.state.array).toEqual([2, 5, 4, 1]);
    expect(right.event.audioCue.type).toBe('swap');

    // Step to completion
    s = right.state;
    let guard = 0;
    while (s.phase === 'awaiting_prediction' && guard < 20) {
      s = stepSorting(s).state;
      guard++;
    }
    expect(s.phase).toBe('sorted');
    expect(s.array).toEqual([1, 2, 4, 5]);
  });
});

describe('Linked List Engine', () => {
  it('creates, inserts, deletes, traverses, explores pointers, and detects invalid operations', () => {
    const empty = createEmptyLinkedListState();

    // Invalid delete on empty list
    const invalidDel = deleteLinkedListNode(empty, 10);
    expect(invalidDel.event.audioCue.type).toBe('invalid');

    // Create & insert
    let state = createLinkedListFromValues(empty, [10, 20, 30]).state;
    state = insertLinkedListNode(state, 5, 'head').state;
    state = insertLinkedListNode(state, 40, 'tail').state;

    const traversed = traverseLinkedList(state);
    expect(traversed.state.lastTraversal).toEqual([5, 10, 20, 30, 40]);

    // Delete middle & missing
    state = deleteLinkedListNode(state, 20).state;
    expect(traverseLinkedList(state).state.lastTraversal).toEqual([5, 10, 30, 40]);

    const missingDel = deleteLinkedListNode(state, 999);
    expect(missingDel.event.audioCue.type).toBe('invalid');

    // Pointer exploration past tail -> invalid
    const atTail = exploreLinkedListPointer(state, 'tail').state;
    const pastTail = exploreLinkedListPointer(atTail, 'next');
    expect(pastTail.event.audioCue.type).toBe('invalid');
    expect(pastTail.event.spokenExplanation).toContain('null');
  });
});

describe('History Timeline (Undo, Redo, Restart, Deterministic Replay)', () => {
  it('maintains immutable snapshots across undo, redo, restart, and replay', () => {
    let timeline = createHistoryTimeline(createEmptyBSTState());
    const r1 = createBSTFromValues(getCurrentState(timeline), [50, 30, 70]);
    timeline = pushTimelineEvent(timeline, r1.event).timeline;
    const r2 = insertIntoBST(getCurrentState(timeline), 40);
    timeline = pushTimelineEvent(timeline, r2.event).timeline;

    expect(Object.keys(getCurrentState(timeline).nodes)).toHaveLength(4);

    // Undo
    const undone = undoTimeline(timeline);
    timeline = undone.timeline;
    expect(Object.keys(getCurrentState(timeline).nodes)).toHaveLength(3);

    // Redo
    const redone = redoTimeline(timeline);
    timeline = redone.timeline;
    expect(Object.keys(getCurrentState(timeline).nodes)).toHaveLength(4);

    // Deterministic replay to step 1
    const step1State = deterministicReplay(timeline, 1);
    expect(Object.keys(step1State.nodes)).toHaveLength(3);

    // Restart
    const restarted = restartTimeline(timeline);
    expect(Object.keys(getCurrentState(restarted).nodes)).toHaveLength(0);
  });
});
