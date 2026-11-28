import { describe, expect, it } from 'vitest';
import {
  createBSTFromValues,
  createEmptyBSTState,
  exploreBSTNode,
  insertIntoBST,
  startBSTSearch,
  submitBSTPrediction,
  traverseBST,
} from '../../src/engine/bst';
import {
  createInitialRuntimeState,
  dispatchRuntimeCommand,
} from '../../src/runtime/labController';

describe('Binary Search Tree Engine & End-to-End Voice Flow', () => {
  it('executes the complete Section 4 BST voice flow deterministically', () => {
    let state = createInitialRuntimeState();

    // 1. Open tree laboratory
    let out = dispatchRuntimeCommand(state, 'Open tree laboratory.');
    state = out.state;
    expect(out.spoken).toBe('Binary search tree laboratory opened. Tell me the values.');

    // 2. Create tree with 7 values -> asks confirmation
    out = dispatchRuntimeCommand(
      state,
      'Create a tree with fifty, thirty, seventy, twenty, forty, sixty and eighty.'
    );
    state = out.state;
    expect(state.voiceState).toBe('Confirmation');
    expect(out.spoken).toContain('I heard 7 values');
    expect(out.spoken).toContain('50, 30, 70, 20, 40, 60, and 80');
    expect(out.spoken).toContain('Confirm?');

    // 3. Confirm -> constructs tree
    out = dispatchRuntimeCommand(state, 'Confirm.');
    state = out.state;
    expect(state.voiceState).toBe('Feedback');
    expect(out.spoken).toContain('Binary search tree created with 7 nodes');

    // 4. Search for forty, one step at a time
    out = dispatchRuntimeCommand(state, 'Search for forty, one step at a time.');
    state = out.state;
    expect(out.spoken).toBe('Currently at 50. Is 40 smaller or greater?');

    // 5. Incorrect prediction ("Greater") does NOT move or corrupt algorithm
    out = dispatchRuntimeCommand(state, 'Greater');
    state = out.state;
    expect(out.cue?.type).toBe('invalid');
    expect(out.spoken).toContain('Not quite');
    expect(out.spoken).toContain('40 is smaller than 50');

    // 6. Correct prediction ("Smaller") -> moves left to 30 with left-channel cue
    out = dispatchRuntimeCommand(state, 'Smaller.');
    state = out.state;
    expect(out.cue?.type).toBe('left');
    expect(out.spoken).toContain('Correct. Moving left to 30.');
    expect(out.spoken).toContain('Currently at 30. Is 40 smaller or greater?');

    // 7. Correct prediction ("Greater") -> moves right to 40 and finds target
    out = dispatchRuntimeCommand(state, 'Greater.');
    state = out.state;
    expect(out.cue?.type).toBe('found');
    expect(out.spoken).toContain('Found 40!');
    expect(out.spoken).toContain('Search path: 50, 30, 40');
    expect(out.spoken).toContain('Total comparisons: 3');
  });

  it('handles insertion, exploration, and traversals accurately', () => {
    const empty = createEmptyBSTState();
    const created = createBSTFromValues(empty, [50, 30, 70, 20, 40]);
    const inserted = insertIntoBST(created.state, 60);
    expect(inserted.event.operationType).toBe('INSERT_NODE');

    const inorder = traverseBST(inserted.state, 'inorder');
    expect(inorder.state.traversalResult?.values).toEqual([20, 30, 40, 50, 60, 70]);

    const preorder = traverseBST(inserted.state, 'preorder');
    expect(preorder.state.traversalResult?.values).toEqual([50, 30, 20, 40, 70, 60]);

    const postorder = traverseBST(inserted.state, 'postorder');
    expect(postorder.state.traversalResult?.values).toEqual([20, 40, 30, 60, 70, 50]);

    const atRoot = exploreBSTNode(inserted.state, 'root');
    const leftChild = exploreBSTNode(atRoot.state, 'left');
    expect(leftChild.event.audioCue.type).toBe('left');
    expect(leftChild.event.spokenExplanation).toContain('30');

    const backToParent = exploreBSTNode(leftChild.state, 'parent');
    expect(backToParent.event.spokenExplanation).toContain('50');
  });

  it('reports not-found with exact path and comparison count', () => {
    const created = createBSTFromValues(createEmptyBSTState(), [50, 30, 70]);
    const started = startBSTSearch(created.state, 25, true);
    const step1 = submitBSTPrediction(started.state, 'smaller');
    expect(step1.state.searchSession?.status).toBe('awaiting_prediction');
    const step2 = submitBSTPrediction(step1.state, 'smaller');
    expect(step2.state.searchSession?.status).toBe('not_found');
    expect(step2.event.spokenExplanation).toContain('not in the tree');
    expect(step2.event.spokenExplanation).toContain('Search path: 50, 30');
    expect(step2.event.spokenExplanation).toContain('Total comparisons: 2');
  });
});
