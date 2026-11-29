import type { ExperienceMode, SpatialObject } from '../types/spatial';

export interface SpatialCompilerContext {
  mode: ExperienceMode;
  objects: SpatialObject[];
  selectedObjectId: string | null;
}

export type SpatialCommand =
  | { kind: 'START_EXPLORING' }
  | { kind: 'ASK_WHICH_SCENE' }
  | { kind: 'DESCRIBE_SCENE' }
  | { kind: 'SWITCH_SCENE'; sceneId: string }
  | { kind: 'SWITCH_MODE'; mode: ExperienceMode }
  | { kind: 'FIND_OBJECT'; objectId: string }
  | { kind: 'MOVE_DIRECTION'; direction: 'left' | 'right' | 'up' | 'down' }
  | { kind: 'QUERY_DIRECTION'; direction: 'left' | 'right' | 'up' | 'down' }
  | { kind: 'EXPLORE_BOUNDARY' }
  | { kind: 'NEXT_BOUNDARY_POINT' }
  | { kind: 'WHAT_IS_NEARBY' }
  | { kind: 'COMPARE_OBJECTS'; objectAId?: string; objectBId?: string }
  | { kind: 'ROTATE_SHAPE'; degrees: number }
  | { kind: 'CHECK_DISCOVERY' }
  | { kind: 'REPEAT' }
  | { kind: 'RESUME' }
  | { kind: 'STOP' }
  | { kind: 'GO_BACK' }
  | { kind: 'ZOOM_IN' }
  | { kind: 'ZOOM_OUT' }
  | { kind: 'RETURN_CENTRE' }
  | { kind: 'HELP' }
  | { kind: 'NEEDS_CLARIFICATION'; prompt: string };

function normalize(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[“”"'.!?]/g, '')
    .replace(/\s+/g, ' ');
}

function includesWord(text: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

function findMatchingObjects(text: string, objects: SpatialObject[]): SpatialObject[] {
  const matches: SpatialObject[] = [];
  for (const obj of objects) {
    const label = obj.label.toLowerCase();
    const id = obj.id.toLowerCase().replace(/-/g, ' ');
    if (text.includes(label) || text.includes(id)) {
      matches.push(obj);
    }
  }
  return matches;
}

export function compileSpatialCommand(
  rawText: string,
  ctx: SpatialCompilerContext
): SpatialCommand {
  const text = normalize(rawText);
  if (!text) {
    return {
      kind: 'NEEDS_CLARIFICATION',
      prompt: 'I did not hear a command. Try saying "What is in this scene?" or "Move right".',
    };
  }

  // Transport & global controls
  if (includesWord(text, 'repeat') || includesWord(text, 'say again')) {
    return { kind: 'REPEAT' };
  }
  if (includesWord(text, 'resume') || includesWord(text, 'continue')) {
    return { kind: 'RESUME' };
  }
  if (includesWord(text, 'stop') || includesWord(text, 'pause') || includesWord(text, 'quiet')) {
    return { kind: 'STOP' };
  }
  if (includesWord(text, 'go back') || includesWord(text, 'undo') || includesWord(text, 'previous')) {
    return { kind: 'GO_BACK' };
  }
  if (includesWord(text, 'zoom in')) {
    return { kind: 'ZOOM_IN' };
  }
  if (includesWord(text, 'zoom out')) {
    return { kind: 'ZOOM_OUT' };
  }
  if (
    text.includes('return to the centre') ||
    text.includes('return to the center') ||
    text.includes('go to centre') ||
    text.includes('go to center') ||
    text === 'centre' ||
    text === 'center'
  ) {
    return { kind: 'RETURN_CENTRE' };
  }
  if (includesWord(text, 'help') || text.includes('what can i say')) {
    return { kind: 'HELP' };
  }

  // Start / Mode switching
  if (text === 'start exploring' || text === 'start') {
    return { kind: 'START_EXPLORING' };
  }
  if (text === 'explore' || text === 'open scene' || text === 'change scene' || text === 'switch scene') {
    return { kind: 'ASK_WHICH_SCENE' };
  }
  if (text.includes('experience shapes') || text.includes('shapes mode') || text.includes('open shapes')) {
    return { kind: 'SWITCH_MODE', mode: 'experience-shapes' };
  }
  if (text.includes('spatial discovery') || text.includes('discovery mode') || text.includes('challenge')) {
    return { kind: 'SWITCH_MODE', mode: 'spatial-discovery' };
  }
  if (text.includes('explore scene') || text.includes('scene mode')) {
    return { kind: 'SWITCH_MODE', mode: 'explore-scene' };
  }

  // Scene selection by voice
  if (text.includes('living room')) return { kind: 'SWITCH_SCENE', sceneId: 'living-room' };
  if (text.includes('geometric')) return { kind: 'SWITCH_SCENE', sceneId: 'geometric' };
  if (text.includes('classroom')) return { kind: 'SWITCH_SCENE', sceneId: 'classroom' };
  if (text.includes('floor plan') || text.includes('architectural')) {
    return { kind: 'SWITCH_SCENE', sceneId: 'floor-plan' };
  }
  if (text.includes('everyday') || text.includes('desk objects')) {
    return { kind: 'SWITCH_SCENE', sceneId: 'everyday' };
  }

  // Scene overview
  if (
    text.includes('describe this scene') ||
    text.includes('describe the scene') ||
    text.includes('what is in this scene') ||
    text.includes('what is in the scene') ||
    text.includes('list objects')
  ) {
    return { kind: 'DESCRIBE_SCENE' };
  }

  // Spatial Discovery verification
  if (
    text.includes('check answer') ||
    text.includes('select this') ||
    text.includes('is this it') ||
    text.includes('verify')
  ) {
    return { kind: 'CHECK_DISCOVERY' };
  }

  // Boundary exploration
  if (
    text.includes('explore the boundary') ||
    text.includes('explore boundary') ||
    text.includes('trace boundary') ||
    text.includes('trace the boundary') ||
    text.includes('outline')
  ) {
    return { kind: 'EXPLORE_BOUNDARY' };
  }
  if (text.includes('next corner') || text.includes('next point') || text.includes('next edge')) {
    return { kind: 'NEXT_BOUNDARY_POINT' };
  }

  // Directional relationship queries ("What is to its left?", "What is above it?")
  if (
    text.includes('what is') ||
    text.includes("what's") ||
    text.includes('anything')
  ) {
    if (includesWord(text, 'nearby') || includesWord(text, 'around')) {
      return { kind: 'WHAT_IS_NEARBY' };
    }
    if (includesWord(text, 'left')) return { kind: 'QUERY_DIRECTION', direction: 'left' };
    if (includesWord(text, 'right')) return { kind: 'QUERY_DIRECTION', direction: 'right' };
    if (includesWord(text, 'above') || includesWord(text, 'up') || includesWord(text, 'top')) {
      return { kind: 'QUERY_DIRECTION', direction: 'up' };
    }
    if (includesWord(text, 'below') || includesWord(text, 'down') || includesWord(text, 'under')) {
      return { kind: 'QUERY_DIRECTION', direction: 'down' };
    }
  }

  if (includesWord(text, 'nearby')) {
    return { kind: 'WHAT_IS_NEARBY' };
  }

  // Movement commands
  if (text.includes('move left') || text === 'left') return { kind: 'MOVE_DIRECTION', direction: 'left' };
  if (text.includes('move right') || text === 'right') return { kind: 'MOVE_DIRECTION', direction: 'right' };
  if (text.includes('move up') || text === 'up') return { kind: 'MOVE_DIRECTION', direction: 'up' };
  if (text.includes('move down') || text === 'down') return { kind: 'MOVE_DIRECTION', direction: 'down' };

  // Shape rotation
  if (includesWord(text, 'rotate')) {
    const match = text.match(/(\d+)/);
    const deg = match ? Number(match[1]) : 45;
    return { kind: 'ROTATE_SHAPE', degrees: deg };
  }

  // Compare objects
  const matched = findMatchingObjects(text, ctx.objects);
  if (includesWord(text, 'compare')) {
    if (matched.length >= 2) {
      return { kind: 'COMPARE_OBJECTS', objectAId: matched[0].id, objectBId: matched[1].id };
    }
    if (matched.length === 1 && ctx.selectedObjectId) {
      return { kind: 'COMPARE_OBJECTS', objectAId: ctx.selectedObjectId, objectBId: matched[0].id };
    }
    return { kind: 'COMPARE_OBJECTS' };
  }

  // Find / Take me to / Select object
  if (
    text.includes('find') ||
    text.includes('take me to') ||
    text.includes('go to') ||
    text.includes('select')
  ) {
    if (matched.length === 1) {
      return { kind: 'FIND_OBJECT', objectId: matched[0].id };
    }
    if (matched.length > 1) {
      return {
        kind: 'NEEDS_CLARIFICATION',
        prompt: `I heard more than one object (${matched.map((m) => m.label).join(', ')}). Which one would you like to explore?`,
      };
    }
    const labels = ctx.objects.map((o) => o.label).join(', ');
    return {
      kind: 'NEEDS_CLARIFICATION',
      prompt: `Which object would you like to find? Available objects in this scene: ${labels}.`,
    };
  }

  // Direct object name spoken
  if (matched.length === 1) {
    return { kind: 'FIND_OBJECT', objectId: matched[0].id };
  }

  return {
    kind: 'NEEDS_CLARIFICATION',
    prompt: `I did not understand "${rawText}". Try saying "Describe this scene", "Take me to the table", "Move left", or "Help".`,
  };
}
