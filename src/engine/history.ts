import type { ExecutionEvent } from '../types/runtime';

export interface HistoryTimeline<TState> {
  initialState: TState;
  snapshots: TState[];
  events: ExecutionEvent<TState>[];
  cursor: number; // points to current index in snapshots (0 = initialState)
}

export function createHistoryTimeline<TState>(initialState: TState): HistoryTimeline<TState> {
  return {
    initialState,
    snapshots: [initialState],
    events: [],
    cursor: 0,
  };
}

export function getCurrentState<TState>(timeline: HistoryTimeline<TState>): TState {
  return timeline.snapshots[timeline.cursor];
}

export function pushTimelineEvent<TState>(
  timeline: HistoryTimeline<TState>,
  event: Omit<ExecutionEvent<TState>, 'stepNumber' | 'timestamp'>
): { timeline: HistoryTimeline<TState>; event: ExecutionEvent<TState> } {
  const truncatedSnapshots = timeline.snapshots.slice(0, timeline.cursor + 1);
  const truncatedEvents = timeline.events.slice(0, timeline.cursor);
  const fullEvent: ExecutionEvent<TState> = {
    ...event,
    stepNumber: truncatedEvents.length + 1,
    timestamp: Date.now(),
  };

  const nextTimeline: HistoryTimeline<TState> = {
    initialState: timeline.initialState,
    snapshots: [...truncatedSnapshots, fullEvent.updatedState],
    events: [...truncatedEvents, fullEvent],
    cursor: truncatedSnapshots.length,
  };

  return { timeline: nextTimeline, event: fullEvent };
}

export function canUndoTimeline<TState>(timeline: HistoryTimeline<TState>): boolean {
  return timeline.cursor > 0;
}

export function canRedoTimeline<TState>(timeline: HistoryTimeline<TState>): boolean {
  return timeline.cursor < timeline.snapshots.length - 1;
}

export function undoTimeline<TState>(timeline: HistoryTimeline<TState>): {
  timeline: HistoryTimeline<TState>;
  undoneEvent: ExecutionEvent<TState> | null;
} {
  if (!canUndoTimeline(timeline)) {
    return { timeline, undoneEvent: null };
  }
  const undoneEvent = timeline.events[timeline.cursor - 1] ?? null;
  return {
    timeline: {
      ...timeline,
      cursor: timeline.cursor - 1,
    },
    undoneEvent,
  };
}

export function redoTimeline<TState>(timeline: HistoryTimeline<TState>): {
  timeline: HistoryTimeline<TState>;
  redoneEvent: ExecutionEvent<TState> | null;
} {
  if (!canRedoTimeline(timeline)) {
    return { timeline, redoneEvent: null };
  }
  const redoneEvent = timeline.events[timeline.cursor] ?? null;
  return {
    timeline: {
      ...timeline,
      cursor: timeline.cursor + 1,
    },
    redoneEvent,
  };
}

export function restartTimeline<TState>(timeline: HistoryTimeline<TState>): HistoryTimeline<TState> {
  return createHistoryTimeline(timeline.initialState);
}

export function deterministicReplay<TState>(
  timeline: HistoryTimeline<TState>,
  targetStep: number
): TState {
  const clamped = Math.max(0, Math.min(targetStep, timeline.snapshots.length - 1));
  return timeline.snapshots[clamped];
}
