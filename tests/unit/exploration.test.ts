import { describe, expect, it } from 'vitest';
import {
  createInitialExplorationState,
  dispatchSpatialCommand,
} from '../../src/runtime/explorationController';

describe('SPARSHA Voice-First Spatial Exploration Workflow', () => {
  it('completes the Living Room exploration flow from Section 4A', () => {
    let state = createInitialExplorationState();

    // Start exploring
    let out = dispatchSpatialCommand(state, 'Start exploring.');
    state = out.state;
    expect(state.view).toBe('workspace');
    expect(out.spoken).toContain('Living Room');

    // What is in this scene?
    out = dispatchSpatialCommand(state, 'What is in this scene?');
    state = out.state;
    expect(out.spoken).toContain('a table');
    expect(out.spoken).toContain('a chair');
    expect(out.spoken).toContain('a window');

    // Take me to the table
    out = dispatchSpatialCommand(state, 'Take me to the table.');
    state = out.state;
    expect(state.selectedObjectId).toBe('table');
    expect(out.spoken).toContain('Table selected.');
    expect(out.spoken).toContain('near the centre of the scene');

    // What is to its left?
    out = dispatchSpatialCommand(state, 'What is to its left?');
    state = out.state;
    expect(out.spoken).toBe('A chair is located to the left of the table.');
    expect(out.cue?.kind).toBe('direction');
    expect(out.cue?.point.x).toBeLessThan(0.4);

    // Explore the boundary
    out = dispatchSpatialCommand(state, 'Explore the boundary.');
    state = out.state;
    expect(out.spoken).toContain('Tracing Table');
    expect(out.cue?.kind).toBe('corner');

    // What is above it?
    out = dispatchSpatialCommand(state, 'What is above it?');
    state = out.state;
    expect(out.spoken).toBe('A window is located above the table.');

    // Go back
    out = dispatchSpatialCommand(state, 'Go back.');
    state = out.state;
    expect(out.spoken).toContain('Returned to previous position');
  });

  it('completes Spatial Discovery challenge in Geometric Composition', () => {
    let state = createInitialExplorationState();
    state = dispatchSpatialCommand(state, 'Open geometric composition').state;
    state = dispatchSpatialCommand(state, 'Spatial discovery').state;
    expect(state.scene.discoveryChallenge.prompt).toContain('above the circle');

    // Wrong selection
    state = dispatchSpatialCommand(state, 'Select circle').state;
    let out = dispatchSpatialCommand(state, 'Check answer');
    state = out.state;
    expect(state.discoverySolved).toBe(false);
    expect(out.spoken).toContain('not the target');

    // Correct selection (Triangle)
    state = dispatchSpatialCommand(state, 'Find triangle').state;
    out = dispatchSpatialCommand(state, 'Check answer');
    state = out.state;
    expect(state.discoverySolved).toBe(true);
    expect(out.cue?.kind).toBe('discovery-success');
  });

  it('clarifies incomplete Explore command and maintains context across turns', () => {
    let state = createInitialExplorationState();
    let out = dispatchSpatialCommand(state, 'Explore.');
    state = out.state;
    expect(state.voiceState).toBe('Clarification');
    expect(out.spoken).toContain('Which scene would you like to explore?');

    out = dispatchSpatialCommand(state, 'Living room');
    state = out.state;
    expect(out.spoken).toContain('Living Room opened.');

    out = dispatchSpatialCommand(state, 'Find the chair');
    state = out.state;
    expect(out.spoken).toContain('Chair selected.');
    expect(out.spoken).toContain('to the left of the table');
  });

  it('asks targeted clarification for incomplete or unclear commands and never exposes raw UNSUPPORTED', () => {
    let state = createInitialExplorationState();
    let out = dispatchSpatialCommand(state, 'Find');
    state = out.state;
    expect(state.voiceState).toBe('Clarification');
    expect(out.spoken).toContain('Which object would you like to find?');
    expect(out.spoken).not.toContain('UNSUPPORTED');

    out = dispatchSpatialCommand(state, 'gibberish phrase');
    state = out.state;
    expect(out.suggestKeyboardInput).toBe(true);
    expect(out.spoken).not.toContain('UNSUPPORTED');
  });
});
