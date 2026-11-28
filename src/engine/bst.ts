import type { AudioCueDescriptor, ExecutionEvent } from '../types/runtime';

export interface BSTNode {
  id: string;
  value: number;
  leftId: string | null;
  rightId: string | null;
  parentId: string | null;
}

export interface BSTSearchSession {
  target: number;
  currentId: string | null;
  path: number[];
  comparisons: number;
  status: 'awaiting_prediction' | 'found' | 'not_found';
  stepByStep: boolean;
}

export interface BSTState {
  nodes: Record<string, BSTNode>;
  rootId: string | null;
  currentId: string | null;
  searchSession: BSTSearchSession | null;
  traversalResult: { order: 'inorder' | 'preorder' | 'postorder'; values: number[] } | null;
  nextNodeSeq: number;
}

export type BSTEventDraft = Omit<ExecutionEvent<BSTState>, 'stepNumber' | 'timestamp'>;

export interface BSTOperationResult {
  state: BSTState;
  event: BSTEventDraft;
}

export function createEmptyBSTState(): BSTState {
  return {
    nodes: {},
    rootId: null,
    currentId: null,
    searchSession: null,
    traversalResult: null,
    nextNodeSeq: 1,
  };
}

function cloneNodes(nodes: Record<string, BSTNode>): Record<string, BSTNode> {
  const copy: Record<string, BSTNode> = {};
  for (const [id, node] of Object.entries(nodes)) {
    copy[id] = { ...node };
  }
  return copy;
}

function getMinMax(nodes: Record<string, BSTNode>): { minValue: number; maxValue: number } {
  const values = Object.values(nodes).map((n) => n.value);
  if (values.length === 0) {
    return { minValue: 0, maxValue: 100 };
  }
  return {
    minValue: Math.min(...values),
    maxValue: Math.max(...values),
  };
}

function insertSingleValue(
  nodes: Record<string, BSTNode>,
  rootId: string | null,
  seq: number,
  value: number
): {
  nodes: Record<string, BSTNode>;
  rootId: string;
  insertedId: string | null;
  duplicate: boolean;
  path: number[];
  lastDirection: 'left' | 'right' | 'root';
  nextSeq: number;
} {
  const nextNodes = cloneNodes(nodes);
  if (rootId === null) {
    const id = `node-${seq}`;
    nextNodes[id] = {
      id,
      value,
      leftId: null,
      rightId: null,
      parentId: null,
    };
    return {
      nodes: nextNodes,
      rootId: id,
      insertedId: id,
      duplicate: false,
      path: [value],
      lastDirection: 'root',
      nextSeq: seq + 1,
    };
  }

  let currentId: string | null = rootId;
  const path: number[] = [];
  let parentId: string | null = null;
  let direction: 'left' | 'right' = 'left';

  while (currentId !== null) {
    const current: BSTNode = nextNodes[currentId];
    path.push(current.value);
    if (value === current.value) {
      return {
        nodes,
        rootId,
        insertedId: null,
        duplicate: true,
        path,
        lastDirection: 'root',
        nextSeq: seq,
      };
    }
    parentId = currentId;
    if (value < current.value) {
      direction = 'left';
      currentId = current.leftId;
    } else {
      direction = 'right';
      currentId = current.rightId;
    }
  }

  const newId = `node-${seq}`;
  nextNodes[newId] = {
    id: newId,
    value,
    leftId: null,
    rightId: null,
    parentId,
  };
  if (parentId !== null) {
    if (direction === 'left') {
      nextNodes[parentId].leftId = newId;
    } else {
      nextNodes[parentId].rightId = newId;
    }
  }

  return {
    nodes: nextNodes,
    rootId,
    insertedId: newId,
    duplicate: false,
    path: [...path, value],
    lastDirection: direction,
    nextSeq: seq + 1,
  };
}

export function createBSTFromValues(prevState: BSTState, values: number[]): BSTOperationResult {
  if (values.length === 0) {
    const cue: AudioCueDescriptor = {
      type: 'invalid',
      description: 'Warning tone: no values provided to create tree.',
    };
    return {
      state: prevState,
      event: {
        operationType: 'CREATE_TREE_INVALID',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'No values were provided to create a binary search tree.',
        audioCue: cue,
      },
    };
  }

  let nodes: Record<string, BSTNode> = {};
  let rootId: string | null = null;
  let seq = 1;
  const insertedValues: number[] = [];
  const duplicates: number[] = [];

  for (const val of values) {
    const res = insertSingleValue(nodes, rootId, seq, val);
    if (res.duplicate) {
      duplicates.push(val);
    } else {
      nodes = res.nodes;
      rootId = res.rootId;
      seq = res.nextSeq;
      insertedValues.push(val);
    }
  }

  const nextState: BSTState = {
    nodes,
    rootId,
    currentId: rootId,
    searchSession: null,
    traversalResult: null,
    nextNodeSeq: seq,
  };

  const { minValue, maxValue } = getMinMax(nodes);
  const rootVal = rootId ? nodes[rootId].value : values[0];
  const dupNote =
    duplicates.length > 0 ? ` Skipped duplicate values: ${duplicates.join(', ')}.` : '';
  const spoken = `Binary search tree created with ${insertedValues.length} nodes: ${insertedValues.join(', ')}. Root is ${rootVal}.${dupNote}`;

  return {
    state: nextState,
    event: {
      operationType: 'CREATE_TREE',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: Object.keys(nodes),
      spokenExplanation: spoken,
      audioCue: {
        type: 'confirm',
        value: rootVal,
        minValue,
        maxValue,
        description: `Confirmation tone: tree created with root ${rootVal}.`,
      },
    },
  };
}

export function insertIntoBST(prevState: BSTState, value: number): BSTOperationResult {
  const res = insertSingleValue(prevState.nodes, prevState.rootId, prevState.nextNodeSeq, value);
  if (res.duplicate) {
    const cue: AudioCueDescriptor = {
      type: 'invalid',
      value,
      description: `Warning tone: ${value} is already in the tree.`,
    };
    return {
      state: prevState,
      event: {
        operationType: 'INSERT_DUPLICATE',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: `${value} is already in the binary search tree. Duplicate values are not inserted.`,
        audioCue: cue,
      },
    };
  }

  const nextState: BSTState = {
    nodes: res.nodes,
    rootId: res.rootId,
    currentId: res.insertedId,
    searchSession: null,
    traversalResult: null,
    nextNodeSeq: res.nextSeq,
  };

  const { minValue, maxValue } = getMinMax(res.nodes);
  const cueType = res.lastDirection === 'left' ? 'left' : res.lastDirection === 'right' ? 'right' : 'confirm';
  const spoken =
    res.lastDirection === 'root'
      ? `Inserted ${value} as the root of the binary search tree.`
      : `Inserted ${value} to the ${res.lastDirection} along path ${res.path.join(', ')}.`;

  return {
    state: nextState,
    event: {
      operationType: 'INSERT_NODE',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: res.insertedId ? [res.insertedId] : [],
      spokenExplanation: spoken,
      audioCue: {
        type: cueType,
        value,
        minValue,
        maxValue,
        description:
          cueType === 'left'
            ? `Left-channel tone for inserting ${value}.`
            : cueType === 'right'
              ? `Right-channel tone for inserting ${value}.`
              : `Confirmation tone for root ${value}.`,
      },
    },
  };
}

export function startBSTSearch(
  prevState: BSTState,
  target: number,
  stepByStep: boolean
): BSTOperationResult {
  if (prevState.rootId === null) {
    return {
      state: prevState,
      event: {
        operationType: 'SEARCH_EMPTY_TREE',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'The binary search tree is empty. Create a tree or insert values first.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: tree is empty.',
        },
      },
    };
  }

  const root = prevState.nodes[prevState.rootId];
  const { minValue, maxValue } = getMinMax(prevState.nodes);

  if (root.value === target) {
    const nextState: BSTState = {
      ...prevState,
      currentId: root.id,
      searchSession: {
        target,
        currentId: root.id,
        path: [root.value],
        comparisons: 1,
        status: 'found',
        stepByStep,
      },
    };
    return {
      state: nextState,
      event: {
        operationType: 'SEARCH_FOUND',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: [root.id],
        spokenExplanation: `Currently at ${root.value}. Found ${target}! Search path: ${root.value}. Total comparisons: 1.`,
        audioCue: {
          type: 'found',
          value: root.value,
          minValue,
          maxValue,
          description: `Confirmation chime: found ${target} at root.`,
        },
      },
    };
  }

  if (stepByStep) {
    const nextState: BSTState = {
      ...prevState,
      currentId: root.id,
      searchSession: {
        target,
        currentId: root.id,
        path: [root.value],
        comparisons: 1,
        status: 'awaiting_prediction',
        stepByStep: true,
      },
    };
    return {
      state: nextState,
      event: {
        operationType: 'SEARCH_START_STEP',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: [root.id],
        spokenExplanation: `Currently at ${root.value}. Is ${target} smaller or greater?`,
        audioCue: {
          type: 'compare',
          value: root.value,
          minValue,
          maxValue,
          description: `Comparison tone at node ${root.value}.`,
        },
      },
    };
  }

  // Full deterministic search
  let current: BSTNode | null = root;
  const path: number[] = [];
  let comparisons = 0;
  let foundNode: BSTNode | null = null;

  while (current !== null) {
    comparisons += 1;
    path.push(current.value);
    if (target === current.value) {
      foundNode = current;
      break;
    }
    const nextId: string | null = target < current.value ? current.leftId : current.rightId;
    current = nextId ? prevState.nodes[nextId] : null;
  }

  const nextState: BSTState = {
    ...prevState,
    currentId: foundNode ? foundNode.id : prevState.currentId,
    searchSession: {
      target,
      currentId: foundNode ? foundNode.id : null,
      path,
      comparisons,
      status: foundNode ? 'found' : 'not_found',
      stepByStep: false,
    },
  };

  if (foundNode) {
    return {
      state: nextState,
      event: {
        operationType: 'SEARCH_FOUND',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: [foundNode.id],
        spokenExplanation: `Found ${target}! Search path: ${path.join(', ')}. Total comparisons: ${comparisons}.`,
        audioCue: {
          type: 'found',
          value: target,
          minValue,
          maxValue,
          description: `Confirmation chime: found ${target}.`,
        },
      },
    };
  }

  return {
    state: nextState,
    event: {
      operationType: 'SEARCH_NOT_FOUND',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: [],
      spokenExplanation: `${target} is not in the tree. Search path: ${path.join(', ')}. Total comparisons: ${comparisons}.`,
      audioCue: {
        type: 'invalid',
        description: `Warning tone: ${target} not found.`,
      },
    },
  };
}

export function submitBSTPrediction(
  prevState: BSTState,
  prediction: 'smaller' | 'greater'
): BSTOperationResult & { isCorrect: boolean } {
  const session = prevState.searchSession;
  if (!session || session.status !== 'awaiting_prediction' || !session.currentId) {
    return {
      isCorrect: false,
      state: prevState,
      event: {
        operationType: 'PREDICTION_NO_SESSION',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'No step-by-step search is currently active. Start a search first.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: no active search session.',
        },
      },
    };
  }

  const currentNode = prevState.nodes[session.currentId];
  const { minValue, maxValue } = getMinMax(prevState.nodes);
  const expected: 'smaller' | 'greater' =
    session.target < currentNode.value ? 'smaller' : 'greater';

  if (prediction !== expected) {
    // Do NOT silently alter the algorithm or advance state
    return {
      isCorrect: false,
      state: prevState,
      event: {
        operationType: 'SEARCH_PREDICTION_INCORRECT',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [currentNode.id],
        spokenExplanation: `Not quite. ${session.target} is ${expected} than ${currentNode.value}, not ${prediction}. In a binary search tree, ${expected} values go ${expected === 'smaller' ? 'left' : 'right'}. Currently at ${currentNode.value}. Is ${session.target} smaller or greater?`,
        audioCue: {
          type: 'invalid',
          value: currentNode.value,
          minValue,
          maxValue,
          description: `Gentle warning tone: incorrect prediction at ${currentNode.value}.`,
        },
      },
    };
  }

  const direction = expected === 'smaller' ? 'left' : 'right';
  const nextId = expected === 'smaller' ? currentNode.leftId : currentNode.rightId;

  if (nextId === null) {
    const nextState: BSTState = {
      ...prevState,
      currentId: currentNode.id,
      searchSession: {
        ...session,
        currentId: null,
        status: 'not_found',
      },
    };
    return {
      isCorrect: true,
      state: nextState,
      event: {
        operationType: 'SEARCH_NOT_FOUND',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: [currentNode.id],
        spokenExplanation: `Correct. Moving ${direction} from ${currentNode.value}. There is no ${direction} child, so ${session.target} is not in the tree. Search path: ${session.path.join(', ')}. Total comparisons: ${session.comparisons}.`,
        audioCue: {
          type: direction,
          value: currentNode.value,
          minValue,
          maxValue,
          description: `${direction === 'left' ? 'Left' : 'Right'}-channel movement tone; reached empty child.`,
        },
      },
    };
  }

  const nextNode = prevState.nodes[nextId];
  const nextPath = [...session.path, nextNode.value];
  const nextComparisons = session.comparisons + 1;

  if (nextNode.value === session.target) {
    const nextState: BSTState = {
      ...prevState,
      currentId: nextNode.id,
      searchSession: {
        ...session,
        currentId: nextNode.id,
        path: nextPath,
        comparisons: nextComparisons,
        status: 'found',
      },
    };
    return {
      isCorrect: true,
      state: nextState,
      event: {
        operationType: 'SEARCH_FOUND',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: [nextNode.id],
        spokenExplanation: `Correct. Moving ${direction} to ${nextNode.value}. Found ${session.target}! Search path: ${nextPath.join(', ')}. Total comparisons: ${nextComparisons}.`,
        audioCue: {
          type: 'found',
          value: nextNode.value,
          minValue,
          maxValue,
          description: `Moving ${direction} and confirmation chime: found ${session.target}.`,
        },
      },
    };
  }

  const nextState: BSTState = {
    ...prevState,
    currentId: nextNode.id,
    searchSession: {
      ...session,
      currentId: nextNode.id,
      path: nextPath,
      comparisons: nextComparisons,
      status: 'awaiting_prediction',
    },
  };

  return {
    isCorrect: true,
    state: nextState,
    event: {
      operationType: 'SEARCH_STEP',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: [nextNode.id],
      spokenExplanation: `Correct. Moving ${direction} to ${nextNode.value}. Currently at ${nextNode.value}. Is ${session.target} smaller or greater?`,
      audioCue: {
        type: direction,
        value: nextNode.value,
        minValue,
        maxValue,
        description: `${direction === 'left' ? 'Left' : 'Right'}-channel movement tone to ${nextNode.value}.`,
      },
    },
  };
}

export function stepBSTSearch(prevState: BSTState): BSTOperationResult {
  const session = prevState.searchSession;
  if (!session || session.status !== 'awaiting_prediction' || !session.currentId) {
    return {
      state: prevState,
      event: {
        operationType: 'STEP_UNAVAILABLE',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'No active step-by-step search to advance. Start a search or explore nodes.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: no active step.',
        },
      },
    };
  }

  const currentNode = prevState.nodes[session.currentId];
  const expected: 'smaller' | 'greater' =
    session.target < currentNode.value ? 'smaller' : 'greater';
  return submitBSTPrediction(prevState, expected);
}

export function exploreBSTNode(
  prevState: BSTState,
  target: 'left' | 'right' | 'parent' | 'current' | 'root'
): BSTOperationResult {
  if (prevState.rootId === null) {
    return {
      state: prevState,
      event: {
        operationType: 'EXPLORE_EMPTY',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'The binary search tree is empty.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: tree is empty.',
        },
      },
    };
  }

  const currentId = prevState.currentId ?? prevState.rootId;
  const current = prevState.nodes[currentId];
  const { minValue, maxValue } = getMinMax(prevState.nodes);

  if (target === 'current') {
    const leftText = current.leftId ? `${prevState.nodes[current.leftId].value}` : 'none';
    const rightText = current.rightId ? `${prevState.nodes[current.rightId].value}` : 'none';
    const parentText = current.parentId ? `${prevState.nodes[current.parentId].value}` : 'none (root)';
    return {
      state: { ...prevState, currentId },
      event: {
        operationType: 'EXPLORE_CURRENT',
        previousState: prevState,
        updatedState: { ...prevState, currentId },
        affectedElements: [currentId],
        spokenExplanation: `Currently at ${current.value}. Left child: ${leftText}. Right child: ${rightText}. Parent: ${parentText}.`,
        audioCue: {
          type: 'value',
          value: current.value,
          minValue,
          maxValue,
          description: `Pitch cue for node value ${current.value}.`,
        },
      },
    };
  }

  if (target === 'root') {
    const root = prevState.nodes[prevState.rootId];
    const nextState: BSTState = { ...prevState, currentId: root.id };
    return {
      state: nextState,
      event: {
        operationType: 'EXPLORE_ROOT',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: [root.id],
        spokenExplanation: `Moved to root node ${root.value}.`,
        audioCue: {
          type: 'value',
          value: root.value,
          minValue,
          maxValue,
          description: `Pitch cue for root value ${root.value}.`,
        },
      },
    };
  }

  const nextId =
    target === 'left'
      ? current.leftId
      : target === 'right'
        ? current.rightId
        : current.parentId;

  if (!nextId) {
    return {
      state: prevState,
      event: {
        operationType: 'EXPLORE_MISSING',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [currentId],
        spokenExplanation: `Node ${current.value} has no ${target === 'parent' ? 'parent (it is the root)' : `${target} child`}.`,
        audioCue: {
          type: 'invalid',
          value: current.value,
          minValue,
          maxValue,
          description: `Warning tone: no ${target} from ${current.value}.`,
        },
      },
    };
  }

  const nextNode = prevState.nodes[nextId];
  const nextState: BSTState = { ...prevState, currentId: nextNode.id };
  const cueType = target === 'left' ? 'left' : target === 'right' ? 'right' : 'step';

  return {
    state: nextState,
    event: {
      operationType: `EXPLORE_${target.toUpperCase()}`,
      previousState: prevState,
      updatedState: nextState,
      affectedElements: [nextNode.id],
      spokenExplanation: `Moved to ${target === 'parent' ? 'parent' : `${target} child`}: ${nextNode.value}.`,
      audioCue: {
        type: cueType,
        value: nextNode.value,
        minValue,
        maxValue,
        description:
          cueType === 'left'
            ? `Left-channel tone for ${nextNode.value}.`
            : cueType === 'right'
              ? `Right-channel tone for ${nextNode.value}.`
              : `Step tone for parent ${nextNode.value}.`,
      },
    },
  };
}

export function traverseBST(
  prevState: BSTState,
  order: 'inorder' | 'preorder' | 'postorder'
): BSTOperationResult {
  if (prevState.rootId === null) {
    return {
      state: prevState,
      event: {
        operationType: 'TRAVERSE_EMPTY',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'The binary search tree is empty.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: tree is empty.',
        },
      },
    };
  }

  const result: number[] = [];
  const visit = (id: string | null) => {
    if (!id) return;
    const node = prevState.nodes[id];
    if (order === 'preorder') result.push(node.value);
    visit(node.leftId);
    if (order === 'inorder') result.push(node.value);
    visit(node.rightId);
    if (order === 'postorder') result.push(node.value);
  };
  visit(prevState.rootId);

  const nextState: BSTState = {
    ...prevState,
    traversalResult: { order, values: result },
  };
  const { minValue, maxValue } = getMinMax(prevState.nodes);

  return {
    state: nextState,
    event: {
      operationType: `TRAVERSE_${order.toUpperCase()}`,
      previousState: prevState,
      updatedState: nextState,
      affectedElements: Object.keys(prevState.nodes),
      spokenExplanation: `${order.charAt(0).toUpperCase() + order.slice(1)} traversal: ${result.join(', ')}.`,
      audioCue: {
        type: 'confirm',
        value: result[0],
        minValue,
        maxValue,
        description: `Confirmation tone for ${order} traversal.`,
      },
    },
  };
}
