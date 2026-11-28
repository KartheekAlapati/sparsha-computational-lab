import type { ExecutionEvent } from '../types/runtime';

export interface LinkedListNode {
  id: string;
  value: number;
  nextId: string | null;
}

export interface LinkedListState {
  nodes: Record<string, LinkedListNode>;
  headId: string | null;
  tailId: string | null;
  currentId: string | null;
  length: number;
  nextNodeSeq: number;
  lastTraversal: number[] | null;
}

export type LinkedListEventDraft = Omit<ExecutionEvent<LinkedListState>, 'stepNumber' | 'timestamp'>;

export interface LinkedListOperationResult {
  state: LinkedListState;
  event: LinkedListEventDraft;
}

export function createEmptyLinkedListState(): LinkedListState {
  return {
    nodes: {},
    headId: null,
    tailId: null,
    currentId: null,
    length: 0,
    nextNodeSeq: 1,
    lastTraversal: null,
  };
}

function cloneNodes(nodes: Record<string, LinkedListNode>): Record<string, LinkedListNode> {
  const copy: Record<string, LinkedListNode> = {};
  for (const [id, node] of Object.entries(nodes)) {
    copy[id] = { ...node };
  }
  return copy;
}

function toValueArray(nodes: Record<string, LinkedListNode>, headId: string | null): number[] {
  const values: number[] = [];
  let cur = headId;
  while (cur) {
    const node = nodes[cur];
    if (!node) break;
    values.push(node.value);
    cur = node.nextId;
  }
  return values;
}

function getMinMax(values: number[]): { minValue: number; maxValue: number } {
  if (values.length === 0) return { minValue: 0, maxValue: 100 };
  return { minValue: Math.min(...values), maxValue: Math.max(...values) };
}

export function createLinkedListFromValues(
  prevState: LinkedListState,
  values: number[]
): LinkedListOperationResult {
  if (values.length === 0) {
    return {
      state: prevState,
      event: {
        operationType: 'CREATE_LIST_INVALID',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'No values were provided to create the linked list.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: no values provided.',
        },
      },
    };
  }

  const nodes: Record<string, LinkedListNode> = {};
  let headId: string | null = null;
  let tailId: string | null = null;
  let seq = 1;

  for (const val of values) {
    const id = `ll-${seq++}`;
    nodes[id] = { id, value: val, nextId: null };
    if (!headId) {
      headId = id;
      tailId = id;
    } else if (tailId) {
      nodes[tailId].nextId = id;
      tailId = id;
    }
  }

  const nextState: LinkedListState = {
    nodes,
    headId,
    tailId,
    currentId: headId,
    length: values.length,
    nextNodeSeq: seq,
    lastTraversal: null,
  };
  const { minValue, maxValue } = getMinMax(values);

  return {
    state: nextState,
    event: {
      operationType: 'CREATE_LIST',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: Object.keys(nodes),
      spokenExplanation: `Linked list created with ${values.length} nodes: ${values.join(', ')}. Head is ${values[0]}.`,
      audioCue: {
        type: 'confirm',
        value: values[0],
        minValue,
        maxValue,
        description: `Confirmation tone: linked list created with head ${values[0]}.`,
      },
    },
  };
}

export function insertLinkedListNode(
  prevState: LinkedListState,
  value: number,
  position: 'head' | 'tail' = 'tail'
): LinkedListOperationResult {
  const nodes = cloneNodes(prevState.nodes);
  const id = `ll-${prevState.nextNodeSeq}`;
  let headId = prevState.headId;
  let tailId = prevState.tailId;

  if (!headId) {
    nodes[id] = { id, value, nextId: null };
    headId = id;
    tailId = id;
  } else if (position === 'head') {
    nodes[id] = { id, value, nextId: headId };
    headId = id;
  } else {
    nodes[id] = { id, value, nextId: null };
    if (tailId) {
      nodes[tailId].nextId = id;
    }
    tailId = id;
  }

  const values = toValueArray(nodes, headId);
  const { minValue, maxValue } = getMinMax(values);
  const nextState: LinkedListState = {
    nodes,
    headId,
    tailId,
    currentId: id,
    length: prevState.length + 1,
    nextNodeSeq: prevState.nextNodeSeq + 1,
    lastTraversal: null,
  };

  return {
    state: nextState,
    event: {
      operationType: position === 'head' ? 'INSERT_HEAD' : 'INSERT_TAIL',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: [id],
      spokenExplanation: `Inserted ${value} at the ${position} of the linked list. List now has ${nextState.length} nodes.`,
      audioCue: {
        type: position === 'head' ? 'left' : 'right',
        value,
        minValue,
        maxValue,
        description: `Inserted ${value} at ${position}.`,
      },
    },
  };
}

export function deleteLinkedListNode(
  prevState: LinkedListState,
  value: number
): LinkedListOperationResult {
  if (!prevState.headId) {
    return {
      state: prevState,
      event: {
        operationType: 'DELETE_EMPTY_INVALID',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'Invalid operation: cannot delete from an empty linked list.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: cannot delete from empty linked list.',
        },
      },
    };
  }

  const nodes = cloneNodes(prevState.nodes);
  let prevId: string | null = null;
  let curId: string | null = prevState.headId;

  while (curId !== null) {
    const node: LinkedListNode = nodes[curId];
    if (node.value === value) {
      let headId: string | null = prevState.headId;
      let tailId: string | null = prevState.tailId;

      if (prevId === null) {
        headId = node.nextId;
        if (headId === null) tailId = null;
      } else {
        nodes[prevId].nextId = node.nextId;
        if (node.nextId === null) {
          tailId = prevId;
        }
      }

      delete nodes[curId];
      const nextCurrentId =
        prevState.currentId === curId ? (node.nextId ?? prevId ?? headId) : prevState.currentId;

      const values = toValueArray(nodes, headId);
      const { minValue, maxValue } = getMinMax(values);
      const nextState: LinkedListState = {
        nodes,
        headId,
        tailId,
        currentId: nextCurrentId,
        length: prevState.length - 1,
        nextNodeSeq: prevState.nextNodeSeq,
        lastTraversal: null,
      };

      return {
        state: nextState,
        event: {
          operationType: 'DELETE_NODE',
          previousState: prevState,
          updatedState: nextState,
          affectedElements: [curId],
          spokenExplanation: `Deleted ${value} from the linked list. ${nextState.length === 0 ? 'The list is now empty.' : `Remaining nodes: ${values.join(', ')}.`}`,
          audioCue: {
            type: 'confirm',
            value,
            minValue,
            maxValue,
            description: `Confirmation tone: deleted ${value}.`,
          },
        },
      };
    }
    prevId = curId;
    curId = node.nextId;
  }

  return {
    state: prevState,
    event: {
      operationType: 'DELETE_NOT_FOUND_INVALID',
      previousState: prevState,
      updatedState: prevState,
      affectedElements: [],
      spokenExplanation: `Invalid operation: value ${value} was not found in the linked list.`,
      audioCue: {
        type: 'invalid',
        value,
        description: `Warning tone: ${value} not found in linked list.`,
      },
    },
  };
}

export function traverseLinkedList(prevState: LinkedListState): LinkedListOperationResult {
  if (!prevState.headId) {
    return {
      state: prevState,
      event: {
        operationType: 'TRAVERSE_LIST_EMPTY',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'The linked list is empty.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: linked list is empty.',
        },
      },
    };
  }

  const values = toValueArray(prevState.nodes, prevState.headId);
  const { minValue, maxValue } = getMinMax(values);
  const nextState: LinkedListState = {
    ...prevState,
    lastTraversal: values,
  };

  return {
    state: nextState,
    event: {
      operationType: 'TRAVERSE_LIST',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: Object.keys(prevState.nodes),
      spokenExplanation: `Linked list traversal from head to tail: ${values.join(' -> ')} -> null.`,
      audioCue: {
        type: 'confirm',
        value: values[0],
        minValue,
        maxValue,
        description: `Confirmation tone: traversed ${values.length} nodes.`,
      },
    },
  };
}

export function exploreLinkedListPointer(
  prevState: LinkedListState,
  target: 'next' | 'head' | 'tail' | 'current'
): LinkedListOperationResult {
  if (!prevState.headId) {
    return {
      state: prevState,
      event: {
        operationType: 'EXPLORE_LIST_EMPTY',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'The linked list is empty.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: linked list is empty.',
        },
      },
    };
  }

  const values = toValueArray(prevState.nodes, prevState.headId);
  const { minValue, maxValue } = getMinMax(values);
  const currentId = prevState.currentId ?? prevState.headId;
  const current = prevState.nodes[currentId];

  if (target === 'head') {
    const head = prevState.nodes[prevState.headId];
    const nextVal = head.nextId ? prevState.nodes[head.nextId].value : 'null';
    const nextState: LinkedListState = { ...prevState, currentId: head.id };
    return {
      state: nextState,
      event: {
        operationType: 'EXPLORE_HEAD',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: [head.id],
        spokenExplanation: `At head node ${head.value}. Next pointer points to ${nextVal}.`,
        audioCue: {
          type: 'left',
          value: head.value,
          minValue,
          maxValue,
          description: `Moved to head node ${head.value}.`,
        },
      },
    };
  }

  if (target === 'tail' && prevState.tailId) {
    const tail = prevState.nodes[prevState.tailId];
    const nextState: LinkedListState = { ...prevState, currentId: tail.id };
    return {
      state: nextState,
      event: {
        operationType: 'EXPLORE_TAIL',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: [tail.id],
        spokenExplanation: `At tail node ${tail.value}. Next pointer is null.`,
        audioCue: {
          type: 'right',
          value: tail.value,
          minValue,
          maxValue,
          description: `Moved to tail node ${tail.value}.`,
        },
      },
    };
  }

  if (target === 'current') {
    const nextVal = current.nextId ? prevState.nodes[current.nextId].value : 'null';
    const role =
      current.id === prevState.headId && current.id === prevState.tailId
        ? ' (head and tail)'
        : current.id === prevState.headId
          ? ' (head)'
          : current.id === prevState.tailId
            ? ' (tail)'
            : '';
    return {
      state: { ...prevState, currentId },
      event: {
        operationType: 'EXPLORE_CURRENT',
        previousState: prevState,
        updatedState: { ...prevState, currentId },
        affectedElements: [current.id],
        spokenExplanation: `Currently at node ${current.value}${role}. Next pointer points to ${nextVal}.`,
        audioCue: {
          type: 'value',
          value: current.value,
          minValue,
          maxValue,
          description: `Pitch cue for node ${current.value}.`,
        },
      },
    };
  }

  // target === 'next'
  if (!current.nextId) {
    return {
      state: prevState,
      event: {
        operationType: 'EXPLORE_NEXT_NULL_INVALID',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [current.id],
        spokenExplanation: `Invalid operation: node ${current.value} is the tail, so its next pointer is null.`,
        audioCue: {
          type: 'invalid',
          value: current.value,
          minValue,
          maxValue,
          description: `Warning tone: next pointer of ${current.value} is null.`,
        },
      },
    };
  }

  const nextNode = prevState.nodes[current.nextId];
  const afterVal = nextNode.nextId ? prevState.nodes[nextNode.nextId].value : 'null';
  const nextState: LinkedListState = { ...prevState, currentId: nextNode.id };

  return {
    state: nextState,
    event: {
      operationType: 'EXPLORE_NEXT',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: [nextNode.id],
      spokenExplanation: `Followed next pointer to ${nextNode.value}. Next pointer points to ${afterVal}.`,
      audioCue: {
        type: 'right',
        value: nextNode.value,
        minValue,
        maxValue,
        description: `Right-channel step tone to ${nextNode.value}.`,
      },
    },
  };
}
