import { compileSpatialCommand } from '../compiler/spatialVoiceCompiler';
import {
  clamp01,
  compareObjects,
  computeObjectRelationships,
  describePosition,
  describeRelativeSize,
  findNearbyObjects,
  findObjectAtPoint,
  findObjectsInDirection,
  getBoundaryWaypoints,
  moveSpatialObject,
  rotateSpatialObject,
  type BoundaryWaypoint,
} from '../spatial/geometry';
import { EXAMPLE_SCENES, getSceneById } from '../spatial/scenes';
import type {
  ExperienceMode,
  NormalizedPoint,
  SensoryCue,
  SpatialObject,
  SpatialScene,
  VoiceState,
} from '../types/spatial';

export interface ExplorationSnapshot {
  mode: ExperienceMode;
  scene: SpatialScene;
  cursor: NormalizedPoint;
  selectedObjectId: string | null;
  previousObjectId: string | null;
  boundaryTrace: {
    objectId: string;
    waypointIndex: number;
    waypoints: BoundaryWaypoint[];
  } | null;
  zoomLevel: 1 | 1.5 | 2;
  discoverySolved: boolean;
}

export interface ExplorationState extends ExplorationSnapshot {
  view: 'landing' | 'workspace';
  voiceState: VoiceState;
  spokenFeedback: string;
  lastCue: SensoryCue | null;
  lastTranscript: string;
  interpretedIntent: string;
  history: ExplorationSnapshot[];
  consecutiveFailures: number;
}

export interface ExplorationOutcome {
  state: ExplorationState;
  spoken: string;
  cue: SensoryCue | null;
  pauseSpeechOnly?: boolean;
  suggestKeyboardInput?: boolean;
}

function takeSnapshot(state: ExplorationState): ExplorationSnapshot {
  return {
    mode: state.mode,
    scene: state.scene,
    cursor: { ...state.cursor },
    selectedObjectId: state.selectedObjectId,
    previousObjectId: state.previousObjectId,
    boundaryTrace: state.boundaryTrace
      ? { ...state.boundaryTrace }
      : null,
    zoomLevel: state.zoomLevel,
    discoverySolved: state.discoverySolved,
  };
}

export function createInitialExplorationState(): ExplorationState {
  const initialScene = EXAMPLE_SCENES[0];
  return {
    view: 'landing',
    mode: 'explore-scene',
    scene: initialScene,
    cursor: { x: 0.5, y: 0.5 },
    selectedObjectId: null,
    previousObjectId: null,
    boundaryTrace: null,
    zoomLevel: 1,
    discoverySolved: false,
    voiceState: 'Idle',
    spokenFeedback:
      'Welcome to SPARSHA. Experience beyond sight. Activate Start exploring or press Space to speak.',
    lastCue: null,
    lastTranscript: '',
    interpretedIntent: 'READY',
    history: [],
    consecutiveFailures: 0,
  };
}

function formatObjectList(objects: SpatialObject[]): string {
  const labels = objects.map((o) => `a ${o.label.toLowerCase()}`);
  if (labels.length === 0) return 'no objects';
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`;
}

export function moveCursorToPoint(
  state: ExplorationState,
  nextPoint: NormalizedPoint,
  recordHistory = true
): ExplorationOutcome {
  const point = { x: clamp01(nextPoint.x), y: clamp01(nextPoint.y) };
  const hit = findObjectAtPoint(point, state.scene.objects);
  const prevId = state.selectedObjectId;
  const history = recordHistory ? [...state.history.slice(-19), takeSnapshot(state)] : state.history;

  if (hit && hit.id !== prevId) {
    const posText = describePosition(hit.center);
    const spoken = `Entered ${hit.label}. It is ${posText}.`;
    const cue: SensoryCue = {
      kind: 'enter-object',
      point: hit.center,
      description: `Entered ${hit.label} (${posText}).`,
      vibrateMs: [25, 20, 25],
    };
    return {
      state: {
        ...state,
        cursor: point,
        selectedObjectId: hit.id,
        previousObjectId: prevId ?? state.previousObjectId,
        boundaryTrace: null,
        history,
        voiceState: 'Feedback',
        spokenFeedback: spoken,
        lastCue: cue,
      },
      spoken,
      cue,
    };
  }

  if (!hit && prevId) {
    const prevObj = state.scene.objects.find((o) => o.id === prevId);
    const posText = describePosition(point);
    const spoken = `Exited ${prevObj?.label ?? 'object'}. Now in open space ${posText}.`;
    const cue: SensoryCue = {
      kind: 'exit-object',
      point,
      description: `Exited ${prevObj?.label ?? 'object'} into open space.`,
      vibrateMs: [15],
    };
    return {
      state: {
        ...state,
        cursor: point,
        selectedObjectId: null,
        previousObjectId: prevId,
        boundaryTrace: null,
        history,
        voiceState: 'Feedback',
        spokenFeedback: spoken,
        lastCue: cue,
      },
      spoken,
      cue,
    };
  }

  const posText = describePosition(point);
  const spoken = hit
    ? `Inside ${hit.label}, ${posText}.`
    : `Open space ${posText}.`;
  const cue: SensoryCue = {
    kind: 'position',
    point,
    description: `Position cue ${posText}.`,
  };
  return {
    state: {
      ...state,
      cursor: point,
      boundaryTrace: null,
      history,
      voiceState: 'Feedback',
      spokenFeedback: spoken,
      lastCue: cue,
    },
    spoken,
    cue,
  };
}

export function stepBoundaryTrace(state: ExplorationState): ExplorationOutcome {
  const targetObj =
    state.scene.objects.find((o) => o.id === state.selectedObjectId) ??
    state.scene.objects[0];

  if (!targetObj) {
    const spoken = 'There are no objects in this scene to trace.';
    const cue: SensoryCue = {
      kind: 'clarification',
      point: state.cursor,
      description: 'Clarification tone: no objects to trace.',
    };
    return {
      state: { ...state, spokenFeedback: spoken, lastCue: cue, voiceState: 'Feedback' },
      spoken,
      cue,
    };
  }

  const history = [...state.history.slice(-19), takeSnapshot(state)];
  const activeTrace =
    state.boundaryTrace && state.boundaryTrace.objectId === targetObj.id
      ? state.boundaryTrace
      : {
          objectId: targetObj.id,
          waypointIndex: -1,
          waypoints: getBoundaryWaypoints(targetObj),
        };

  const nextIdx = (activeTrace.waypointIndex + 1) % activeTrace.waypoints.length;
  const wp = activeTrace.waypoints[nextIdx];
  const cornerCount = activeTrace.waypoints.filter((w) => w.isCorner).length;

  const spoken =
    activeTrace.waypointIndex === -1
      ? `Tracing ${targetObj.label} (${targetObj.shape}${cornerCount > 0 ? `, ${cornerCount} corners` : ''}). At ${wp.label}.`
      : `${targetObj.label} boundary: ${wp.label}${wp.isCorner ? ' (corner detected)' : ''}.`;

  const cue: SensoryCue = {
    kind: wp.isCorner ? 'corner' : 'boundary-step',
    point: wp.point,
    description: wp.isCorner
      ? `Corner cue at ${targetObj.label} ${wp.label}.`
      : `Boundary cue at ${targetObj.label} ${wp.label}.`,
    vibrateMs: wp.isCorner ? [40, 20, 40] : [15],
  };

  return {
    state: {
      ...state,
      selectedObjectId: targetObj.id,
      cursor: wp.point,
      boundaryTrace: {
        objectId: targetObj.id,
        waypointIndex: nextIdx,
        waypoints: activeTrace.waypoints,
      },
      history,
      voiceState: 'Feedback',
      spokenFeedback: spoken,
      lastCue: cue,
    },
    spoken,
    cue,
  };
}

export function switchScene(
  state: ExplorationState,
  sceneId: string,
  nextMode?: ExperienceMode
): ExplorationOutcome {
  const scene = getSceneById(sceneId);
  const mode = nextMode ?? state.mode;
  const history = [...state.history.slice(-19), takeSnapshot(state)];
  const spoken =
    mode === 'spatial-discovery'
      ? `${scene.title} opened for Spatial Discovery. Challenge: ${scene.discoveryChallenge.prompt}`
      : `${scene.title} opened. You can explore the scene or select an object.`;
  const cue: SensoryCue = {
    kind: 'enter-object',
    point: { x: 0.5, y: 0.5 },
    description: `Scene ${scene.title} ready.`,
  };

  return {
    state: {
      ...state,
      view: 'workspace',
      mode,
      scene,
      cursor: { x: 0.5, y: 0.5 },
      selectedObjectId: null,
      previousObjectId: null,
      boundaryTrace: null,
      discoverySolved: false,
      history,
      voiceState: 'Feedback',
      spokenFeedback: spoken,
      lastCue: cue,
      consecutiveFailures: 0,
    },
    spoken,
    cue,
  };
}

export function dispatchSpatialCommand(
  state: ExplorationState,
  rawText: string
): ExplorationOutcome {
  const cmd = compileSpatialCommand(rawText, {
    mode: state.mode,
    objects: state.scene.objects,
    selectedObjectId: state.selectedObjectId,
  });

  const base: ExplorationState = {
    ...state,
    lastTranscript: rawText,
    interpretedIntent: cmd.kind,
  };

  switch (cmd.kind) {
    case 'STOP': {
      return {
        state: { ...base, voiceState: 'Idle', spokenFeedback: 'Audio and speech paused. Say "Resume" or "Repeat" when ready.' },
        spoken: 'Audio and speech paused.',
        cue: null,
        pauseSpeechOnly: true,
      };
    }

    case 'RESUME': {
      const spoken = `Resumed exploration in ${state.scene.title}.`;
      const cue: SensoryCue = {
        kind: 'position',
        point: state.cursor,
        description: `Resumed in ${state.scene.title}.`,
      };
      return {
        state: { ...base, voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue, consecutiveFailures: 0 },
        spoken,
        cue,
      };
    }

    case 'ASK_WHICH_SCENE': {
      const spoken =
        'Which scene would you like to explore? Say Living room, Geometric composition, Classroom, Floor plan, or Everyday objects.';
      const cue: SensoryCue = {
        kind: 'clarification',
        point: state.cursor,
        description: 'Asking which scene to open.',
      };
      return {
        state: {
          ...base,
          voiceState: 'Clarification',
          spokenFeedback: spoken,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken,
        cue,
      };
    }

    case 'REPEAT': {
      return {
        state: { ...base, voiceState: 'Feedback', consecutiveFailures: 0 },
        spoken: state.spokenFeedback,
        cue: state.lastCue,
      };
    }

    case 'HELP': {
      const spoken =
        'You can say: Describe this scene, Take me to the table, What is to its left, What is above it, Explore the boundary, Move left or right, Compare objects, Check answer, Go back, or Return to the centre.';
      const cue: SensoryCue = {
        kind: 'position',
        point: state.cursor,
        description: 'Help instructions.',
      };
      return {
        state: { ...base, voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue, consecutiveFailures: 0 },
        spoken,
        cue,
      };
    }

    case 'START_EXPLORING': {
      const spoken = `Exploring ${state.scene.title}. This scene contains ${formatObjectList(state.scene.objects)}. Say "What is in this scene?" or "Find" followed by an object name.`;
      const cue: SensoryCue = {
        kind: 'enter-object',
        point: { x: 0.5, y: 0.5 },
        description: 'Exploration started.',
      };
      return {
        state: {
          ...base,
          view: 'workspace',
          voiceState: 'Feedback',
          spokenFeedback: spoken,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken,
        cue,
      };
    }

    case 'SWITCH_MODE': {
      const targetScene =
        cmd.mode === 'experience-shapes' ? getSceneById('geometric') : state.scene;
      const history = [...state.history.slice(-19), takeSnapshot(state)];
      const spoken =
        cmd.mode === 'spatial-discovery'
          ? `Spatial Discovery mode active. Challenge: ${targetScene.discoveryChallenge.prompt}`
          : cmd.mode === 'experience-shapes'
            ? `Experience Shapes mode active with ${targetScene.title}. Select a shape to trace its boundary, corners, or rotate it.`
            : `Explore Scene mode active in ${targetScene.title}.`;
      const cue: SensoryCue = {
        kind: 'enter-object',
        point: { x: 0.5, y: 0.5 },
        description: `Switched to ${cmd.mode}.`,
      };
      return {
        state: {
          ...base,
          view: 'workspace',
          mode: cmd.mode,
          scene: targetScene,
          selectedObjectId: null,
          boundaryTrace: null,
          discoverySolved: false,
          history,
          voiceState: 'Feedback',
          spokenFeedback: spoken,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken,
        cue,
      };
    }

    case 'SWITCH_SCENE': {
      return switchScene(base, cmd.sceneId);
    }

    case 'DESCRIBE_SCENE': {
      const spoken = `This scene contains ${formatObjectList(state.scene.objects)}. You can explore their positions individually.`;
      const cue: SensoryCue = {
        kind: 'position',
        point: { x: 0.5, y: 0.5 },
        description: `Scene overview of ${state.scene.title}.`,
      };
      return {
        state: { ...base, view: 'workspace', voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue, consecutiveFailures: 0 },
        spoken,
        cue,
      };
    }

    case 'FIND_OBJECT': {
      const obj = state.scene.objects.find((o) => o.id === cmd.objectId);
      if (!obj) {
        const spoken = 'That object is not in the current scene.';
        const cue: SensoryCue = { kind: 'clarification', point: state.cursor, description: 'Object not found.' };
        return { state: { ...base, spokenFeedback: spoken, lastCue: cue }, spoken, cue };
      }
      const history = [...state.history.slice(-19), takeSnapshot(state)];
      const posText = describePosition(obj.center);
      const sizeText = describeRelativeSize(obj, state.scene);
      const rels = computeObjectRelationships(obj, state.scene.objects);
      const primaryRel = rels.find((r) => r.relation !== 'near');
      const relPhrase = primaryRel
        ? (() => {
            const target = state.scene.objects.find((o) => o.id === primaryRel.subjectId);
            if (!target) return '';
            const relWord =
              primaryRel.relation === 'left-of'
                ? 'to the right of'
                : primaryRel.relation === 'right-of'
                  ? 'to the left of'
                  : primaryRel.relation === 'above'
                    ? 'below'
                    : 'above';
            return ` It is ${relWord} the ${target.label.toLowerCase()}.`;
          })()
        : '';
      const spoken = `${obj.label} selected. It is ${posText}.${relPhrase} Shape: ${obj.shape}, ${sizeText}.`;
      const cue: SensoryCue = {
        kind: 'enter-object',
        point: obj.center,
        description: `Directional cue: ${obj.label} ${posText}.`,
        vibrateMs: [25, 20, 25],
      };
      return {
        state: {
          ...base,
          view: 'workspace',
          cursor: obj.center,
          selectedObjectId: obj.id,
          previousObjectId: state.selectedObjectId ?? state.previousObjectId,
          boundaryTrace: null,
          history,
          voiceState: 'Feedback',
          spokenFeedback: spoken,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken,
        cue,
      };
    }

    case 'QUERY_DIRECTION': {
      const activeObj = state.scene.objects.find((o) => o.id === state.selectedObjectId) ?? null;
      const origin = activeObj ? activeObj.center : state.cursor;
      const matches = findObjectsInDirection(origin, activeObj?.id ?? null, cmd.direction, state.scene.objects);
      const dirPhrase =
        cmd.direction === 'left'
          ? 'to the left of'
          : cmd.direction === 'right'
            ? 'to the right of'
            : cmd.direction === 'up'
              ? 'above'
              : 'below';
      const refLabel = activeObj ? `the ${activeObj.label.toLowerCase()}` : 'your current position';

      if (matches.length === 0) {
        const spoken = `There is no object ${dirPhrase} ${refLabel} in this scene.`;
        const cue: SensoryCue = { kind: 'position', point: origin, description: `Nothing ${dirPhrase} ${refLabel}.` };
        return {
          state: { ...base, voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue, consecutiveFailures: 0 },
          spoken,
          cue,
        };
      }

      const nearest = matches[0];
      const spoken = `A ${nearest.label.toLowerCase()} is located ${dirPhrase} ${refLabel}.`;
      const cue: SensoryCue = {
        kind: 'direction',
        point: nearest.center,
        description: `Directional cue toward ${nearest.label} (${dirPhrase} ${refLabel}).`,
      };
      return {
        state: { ...base, voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue, consecutiveFailures: 0 },
        spoken,
        cue,
      };
    }

    case 'MOVE_DIRECTION': {
      if (state.mode === 'experience-shapes' && state.selectedObjectId) {
        const step = 0.08 / state.zoomLevel;
        const dx = cmd.direction === 'left' ? -step : cmd.direction === 'right' ? step : 0;
        const dy = cmd.direction === 'up' ? -step : cmd.direction === 'down' ? step : 0;
        const history = [...state.history.slice(-19), takeSnapshot(state)];
        const updatedObjects = state.scene.objects.map((o) =>
          o.id === state.selectedObjectId ? moveSpatialObject(o, dx, dy) : o
        );
        const moved = updatedObjects.find((o) => o.id === state.selectedObjectId)!;
        const posText = describePosition(moved.center);
        const spoken = `Moved ${moved.label} ${cmd.direction}. It is now ${posText}.`;
        const cue: SensoryCue = {
          kind: 'direction',
          point: moved.center,
          description: `Moved ${moved.label} ${cmd.direction}.`,
        };
        return {
          state: {
            ...base,
            scene: { ...state.scene, objects: updatedObjects },
            cursor: moved.center,
            history,
            voiceState: 'Feedback',
            spokenFeedback: spoken,
            lastCue: cue,
            consecutiveFailures: 0,
          },
          spoken,
          cue,
        };
      }

      const step = 0.14 / state.zoomLevel;
      const dx = cmd.direction === 'left' ? -step : cmd.direction === 'right' ? step : 0;
      const dy = cmd.direction === 'up' ? -step : cmd.direction === 'down' ? step : 0;
      const outcome = moveCursorToPoint(base, {
        x: state.cursor.x + dx,
        y: state.cursor.y + dy,
      });
      return {
        ...outcome,
        state: { ...outcome.state, consecutiveFailures: 0 },
      };
    }

    case 'EXPLORE_BOUNDARY':
    case 'NEXT_BOUNDARY_POINT': {
      const outcome = stepBoundaryTrace(base);
      return {
        ...outcome,
        state: { ...outcome.state, consecutiveFailures: 0 },
      };
    }

    case 'WHAT_IS_NEARBY': {
      const nearby = findNearbyObjects(state.cursor, state.selectedObjectId, state.scene.objects);
      const spoken =
        nearby.length === 0
          ? 'No other objects are immediately nearby your current position.'
          : `Nearby objects: ${nearby.map((o) => `${o.label} (${describePosition(o.center)})`).join('; ')}.`;
      const cue: SensoryCue = {
        kind: 'position',
        point: nearby[0]?.center ?? state.cursor,
        description: 'Nearby objects summary.',
      };
      return {
        state: { ...base, voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue, consecutiveFailures: 0 },
        spoken,
        cue,
      };
    }

    case 'COMPARE_OBJECTS': {
      const objA =
        (cmd.objectAId ? state.scene.objects.find((o) => o.id === cmd.objectAId) : null) ??
        state.scene.objects.find((o) => o.id === state.selectedObjectId) ??
        state.scene.objects[0];
      const objB =
        (cmd.objectBId ? state.scene.objects.find((o) => o.id === cmd.objectBId) : null) ??
        state.scene.objects.find((o) => o.id === state.previousObjectId) ??
        state.scene.objects.find((o) => o.id !== objA?.id);

      if (!objA || !objB) {
        const spoken = 'At least two objects are needed to compare.';
        const cue: SensoryCue = { kind: 'clarification', point: state.cursor, description: 'Need two objects.' };
        return { state: { ...base, spokenFeedback: spoken, lastCue: cue }, spoken, cue };
      }

      const spoken = compareObjects(objA, objB, state.scene);
      const cue: SensoryCue = {
        kind: 'position',
        point: objA.center,
        description: `Compared ${objA.label} and ${objB.label}.`,
      };
      return {
        state: { ...base, voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue, consecutiveFailures: 0 },
        spoken,
        cue,
      };
    }

    case 'ROTATE_SHAPE': {
      const targetId = state.selectedObjectId ?? state.scene.objects[0]?.id;
      if (!targetId) {
        const spoken = 'Select a shape first before rotating.';
        const cue: SensoryCue = { kind: 'clarification', point: state.cursor, description: 'No shape selected.' };
        return { state: { ...base, spokenFeedback: spoken, lastCue: cue }, spoken, cue };
      }
      const history = [...state.history.slice(-19), takeSnapshot(state)];
      const updatedObjects = state.scene.objects.map((o) =>
        o.id === targetId ? rotateSpatialObject(o, cmd.degrees) : o
      );
      const rotated = updatedObjects.find((o) => o.id === targetId)!;
      const spoken = `Rotated ${rotated.label} by ${cmd.degrees} degrees (orientation ${rotated.rotationDeg ?? 0} degrees).`;
      const cue: SensoryCue = {
        kind: 'corner',
        point: rotated.center,
        description: `Rotated ${rotated.label}.`,
      };
      return {
        state: {
          ...base,
          scene: { ...state.scene, objects: updatedObjects },
          selectedObjectId: targetId,
          boundaryTrace: null,
          history,
          voiceState: 'Feedback',
          spokenFeedback: spoken,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken,
        cue,
      };
    }

    case 'CHECK_DISCOVERY': {
      const targetId = state.scene.discoveryChallenge.targetObjectId;
      const targetObj = state.scene.objects.find((o) => o.id === targetId);
      const currentObj = state.scene.objects.find((o) => o.id === state.selectedObjectId);

      if (!currentObj) {
        const spoken = `You are currently in open space. Explore and select an object first. Challenge: ${state.scene.discoveryChallenge.prompt}`;
        const cue: SensoryCue = { kind: 'clarification', point: state.cursor, description: 'No object selected.' };
        return { state: { ...base, spokenFeedback: spoken, lastCue: cue }, spoken, cue };
      }

      if (currentObj.id === targetId) {
        const spoken = `Correct! You found the ${currentObj.label}, ${describePosition(currentObj.center)}. Spatial discovery challenge complete.`;
        const cue: SensoryCue = {
          kind: 'discovery-success',
          point: currentObj.center,
          description: `Discovery success chime: found ${currentObj.label}.`,
          vibrateMs: [40, 30, 70],
        };
        return {
          state: {
            ...base,
            discoverySolved: true,
            voiceState: 'Feedback',
            spokenFeedback: spoken,
            lastCue: cue,
            consecutiveFailures: 0,
          },
          spoken,
          cue,
        };
      }

      const spoken = `You selected ${currentObj.label}, which is ${describePosition(currentObj.center)}, not the target. Hint: ${state.scene.discoveryChallenge.hint}`;
      const cue: SensoryCue = {
        kind: 'clarification',
        point: targetObj ? currentObj.center : state.cursor,
        description: `Not the target object (${currentObj.label}).`,
      };
      return {
        state: { ...base, voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue },
        spoken,
        cue,
      };
    }

    case 'GO_BACK': {
      if (state.history.length === 0) {
        const spoken = 'Already at the starting state of this exploration.';
        const cue: SensoryCue = { kind: 'clarification', point: state.cursor, description: 'No earlier state.' };
        return { state: { ...base, voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue }, spoken, cue };
      }
      const prev = state.history[state.history.length - 1];
      const nextHistory = state.history.slice(0, -1);
      const activeObj = prev.scene.objects.find((o) => o.id === prev.selectedObjectId);
      const spoken = activeObj
        ? `Returned to previous position at ${activeObj.label}.`
        : `Returned to previous position ${describePosition(prev.cursor)}.`;
      const cue: SensoryCue = {
        kind: 'position',
        point: prev.cursor,
        description: 'Returned to previous exploration state.',
      };
      return {
        state: {
          ...base,
          ...prev,
          history: nextHistory,
          voiceState: 'Feedback',
          spokenFeedback: spoken,
          lastCue: cue,
          consecutiveFailures: 0,
        },
        spoken,
        cue,
      };
    }

    case 'ZOOM_IN': {
      const nextZoom: 1 | 1.5 | 2 = state.zoomLevel === 1 ? 1.5 : 2;
      const spoken = `Zoomed in to ${nextZoom}x precision.`;
      const cue: SensoryCue = { kind: 'position', point: state.cursor, description: `Zoom ${nextZoom}x.` };
      return {
        state: { ...base, zoomLevel: nextZoom, voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue, consecutiveFailures: 0 },
        spoken,
        cue,
      };
    }

    case 'ZOOM_OUT': {
      const nextZoom: 1 | 1.5 | 2 = state.zoomLevel === 2 ? 1.5 : 1;
      const spoken = `Zoomed out to ${nextZoom}x.`;
      const cue: SensoryCue = { kind: 'position', point: state.cursor, description: `Zoom ${nextZoom}x.` };
      return {
        state: { ...base, zoomLevel: nextZoom, voiceState: 'Feedback', spokenFeedback: spoken, lastCue: cue, consecutiveFailures: 0 },
        spoken,
        cue,
      };
    }

    case 'RETURN_CENTRE': {
      const outcome = moveCursorToPoint(base, { x: 0.5, y: 0.5 });
      return {
        ...outcome,
        state: { ...outcome.state, consecutiveFailures: 0 },
      };
    }

    case 'NEEDS_CLARIFICATION': {
      const failures = state.consecutiveFailures + 1;
      const fallbackNote =
        failures >= 2
          ? ' Focusing the command input so you can type or use Wispr Flow.'
          : '';
      const spoken = `${cmd.prompt}${fallbackNote}`;
      const cue: SensoryCue = {
        kind: 'clarification',
        point: state.cursor,
        description: 'Clarification requested.',
      };
      return {
        state: {
          ...base,
          voiceState: 'Clarification',
          spokenFeedback: spoken,
          lastCue: cue,
          consecutiveFailures: failures,
        },
        spoken,
        cue,
        suggestKeyboardInput: failures >= 2,
      };
    }
  }
}
