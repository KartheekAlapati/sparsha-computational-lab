import { describe, expect, it } from 'vitest';
import { parseSpokenNumbers } from '../../src/compiler/numberParser';
import { compileVoiceCommand } from '../../src/compiler/voiceCompiler';
import {
  createInitialRuntimeState,
  dispatchRuntimeCommand,
} from '../../src/runtime/labController';

const defaultCtx = {
  activeLab: 'bst' as const,
  awaitingConfirmation: false,
  awaitingBstPrediction: false,
  awaitingSortPrediction: false,
};

describe('Spoken Number Normalization & Indian-Language Voice Compiler', () => {
  it('normalizes English, Telugu transliterated, and Telugu Unicode numbers', () => {
    expect(parseSpokenNumbers('fifty, thirty, seventy, twenty, forty, sixty and eighty').values).toEqual([
      50, 30, 70, 20, 40, 60, 80,
    ]);
    expect(parseSpokenNumbers('nalabhai, yabhai aidu, okati').values).toEqual([40, 55, 1]);
    expect(parseSpokenNumbers('నలభై, యాభై, ౪౦').values).toEqual([40, 50, 40]);
  });

  it('detects ambiguous numbers and refuses to guess', () => {
    const res = parseSpokenNumbers('forty or fifty');
    expect(res.status).toBe('ambiguous');
    expect(res.ambiguousCandidates).toEqual([40, 50]);

    const cmd = compileVoiceCommand('Insert forty or fifty', defaultCtx);
    expect(cmd.kind).toBe('AMBIGUOUS_NUMBER');
  });

  it('parses all mixed Telugu-English prompt examples deterministically', () => {
    expect(compileVoiceCommand('Tree lo forty insert cheyyi.', defaultCtx)).toEqual({
      kind: 'BST_INSERT',
      value: 40,
    });

    expect(compileVoiceCommand('Oka step venakki vellu.', defaultCtx)).toEqual({
      kind: 'UNDO',
    });

    expect(compileVoiceCommand('Search for nalabhai.', defaultCtx)).toEqual({
      kind: 'BST_SEARCH',
      target: 40,
      stepByStep: false,
    });

    expect(compileVoiceCommand('Left side ki vellu.', defaultCtx)).toEqual({
      kind: 'EXPLORE_BST',
      direction: 'left',
    });

    expect(compileVoiceCommand('Array lo five, two, four, one pettu.', {
      ...defaultCtx,
      activeLab: 'sorting',
    })).toEqual({
      kind: 'SORT_CREATE',
      values: [5, 2, 4, 1],
      requiresConfirmation: true,
    });

    expect(compileVoiceCommand('Repeat cheyyi.', defaultCtx)).toEqual({
      kind: 'REPEAT',
    });
  });

  it('handles invalid commands and suggests keyboard fallback after repeated failures', () => {
    let state = createInitialRuntimeState();
    let out = dispatchRuntimeCommand(state, 'foobar unknown command');
    state = out.state;
    expect(state.voiceState).toBe('Clarification');
    expect(out.suggestKeyboardFallback).toBe(false);

    out = dispatchRuntimeCommand(state, 'another unknown command');
    state = out.state;
    expect(state.voiceState).toBe('Clarification');
    expect(out.suggestKeyboardFallback).toBe(true);
  });

  it('cancels pending confirmation without mutating state', () => {
    let state = createInitialRuntimeState();
    let out = dispatchRuntimeCommand(state, 'Create a tree with 50, 30, 70');
    state = out.state;
    expect(state.pendingConfirmation).not.toBeNull();

    out = dispatchRuntimeCommand(state, 'Cancel');
    state = out.state;
    expect(state.pendingConfirmation).toBeNull();
    expect(Object.keys(state.bstTimeline.snapshots[state.bstTimeline.cursor].nodes)).toHaveLength(0);
  });
});
