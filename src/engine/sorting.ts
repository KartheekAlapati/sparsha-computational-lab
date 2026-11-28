import type { ExecutionEvent } from '../types/runtime';

export type SortingAlgorithm = 'bubble' | 'insertion';

export interface SortingState {
  array: number[];
  algorithm: SortingAlgorithm;
  i: number;
  j: number;
  phase: 'idle' | 'awaiting_prediction' | 'sorted';
  comparisons: number;
  swaps: number;
  activeIndices: [number, number] | null;
  sortedIndices: number[];
}

export type SortingEventDraft = Omit<ExecutionEvent<SortingState>, 'stepNumber' | 'timestamp'>;

export interface SortingOperationResult {
  state: SortingState;
  event: SortingEventDraft;
}

export function createEmptySortingState(): SortingState {
  return {
    array: [],
    algorithm: 'bubble',
    i: 0,
    j: 0,
    phase: 'idle',
    comparisons: 0,
    swaps: 0,
    activeIndices: null,
    sortedIndices: [],
  };
}

function getMinMax(arr: number[]): { minValue: number; maxValue: number } {
  if (arr.length === 0) return { minValue: 0, maxValue: 100 };
  return { minValue: Math.min(...arr), maxValue: Math.max(...arr) };
}

export function createSortingArray(
  prevState: SortingState,
  values: number[],
  algorithm: SortingAlgorithm = prevState.algorithm
): SortingOperationResult {
  if (values.length === 0) {
    return {
      state: prevState,
      event: {
        operationType: 'CREATE_ARRAY_INVALID',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'No numbers were provided to create the array.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: no numbers provided.',
        },
      },
    };
  }

  const nextState: SortingState = {
    array: [...values],
    algorithm,
    i: 0,
    j: 0,
    phase: values.length <= 1 ? 'sorted' : 'idle',
    comparisons: 0,
    swaps: 0,
    activeIndices: null,
    sortedIndices: values.length <= 1 ? [0] : [],
  };
  const { minValue, maxValue } = getMinMax(values);

  return {
    state: nextState,
    event: {
      operationType: 'CREATE_ARRAY',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: values.map((_, idx) => `idx-${idx}`),
      spokenExplanation: `Array created with ${values.length} elements: ${values.join(', ')}. Ready for ${algorithm} sort.`,
      audioCue: {
        type: 'confirm',
        value: values[0],
        minValue,
        maxValue,
        description: `Confirmation tone: array created with ${values.length} items.`,
      },
    },
  };
}

export function startSorting(
  prevState: SortingState,
  algorithm: SortingAlgorithm,
  stepByStep: boolean
): SortingOperationResult {
  if (prevState.array.length === 0) {
    return {
      state: prevState,
      event: {
        operationType: 'SORT_EMPTY',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'The array is empty. Add numbers to the array first.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: array is empty.',
        },
      },
    };
  }

  const { minValue, maxValue } = getMinMax(prevState.array);

  if (prevState.array.length === 1) {
    const nextState: SortingState = {
      ...prevState,
      algorithm,
      phase: 'sorted',
      sortedIndices: [0],
      activeIndices: null,
    };
    return {
      state: nextState,
      event: {
        operationType: 'SORT_COMPLETE',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: ['idx-0'],
        spokenExplanation: `Array has one element ${prevState.array[0]}, which is already sorted.`,
        audioCue: {
          type: 'found',
          value: prevState.array[0],
          minValue,
          maxValue,
          description: 'Confirmation chime: array is sorted.',
        },
      },
    };
  }

  if (stepByStep) {
    const startI = algorithm === 'bubble' ? 0 : 1;
    const startJ = 0;
    const idxA = algorithm === 'bubble' ? 0 : 0;
    const idxB = algorithm === 'bubble' ? 1 : 1;
    const a = prevState.array[idxA];
    const b = prevState.array[idxB];

    const nextState: SortingState = {
      ...prevState,
      algorithm,
      i: startI,
      j: startJ,
      phase: 'awaiting_prediction',
      comparisons: 1,
      swaps: 0,
      activeIndices: [idxA, idxB],
      sortedIndices: algorithm === 'insertion' ? [0] : [],
    };

    const prompt =
      algorithm === 'bubble'
        ? `Bubble sort started. Comparing ${a} and ${b}. Should they swap or not swap?`
        : `Insertion sort started. Comparing ${a} and ${b}. Should ${b} swap left with ${a}, or stay?`;

    return {
      state: nextState,
      event: {
        operationType: 'SORT_START_STEP',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: [`idx-${idxA}`, `idx-${idxB}`],
        spokenExplanation: prompt,
        audioCue: {
          type: 'compare',
          value: a,
          minValue,
          maxValue,
          description: `Comparison tones for ${a} and ${b}.`,
        },
      },
    };
  }

  // Full deterministic sort
  const arr = [...prevState.array];
  let comparisons = 0;
  let swaps = 0;

  if (algorithm === 'bubble') {
    for (let i = 0; i < arr.length - 1; i++) {
      for (let j = 0; j < arr.length - 1 - i; j++) {
        comparisons += 1;
        if (arr[j] > arr[j + 1]) {
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          swaps += 1;
        }
      }
    }
  } else {
    for (let i = 1; i < arr.length; i++) {
      let j = i - 1;
      while (j >= 0) {
        comparisons += 1;
        if (arr[j] > arr[j + 1]) {
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          swaps += 1;
          j -= 1;
        } else {
          break;
        }
      }
    }
  }

  const nextState: SortingState = {
    array: arr,
    algorithm,
    i: arr.length - 1,
    j: 0,
    phase: 'sorted',
    comparisons,
    swaps,
    activeIndices: null,
    sortedIndices: arr.map((_, idx) => idx),
  };

  return {
    state: nextState,
    event: {
      operationType: 'SORT_COMPLETE',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: arr.map((_, idx) => `idx-${idx}`),
      spokenExplanation: `${algorithm === 'bubble' ? 'Bubble' : 'Insertion'} sort complete. Sorted array: ${arr.join(', ')}. Total comparisons: ${comparisons}. Total swaps: ${swaps}.`,
      audioCue: {
        type: 'found',
        value: arr[arr.length - 1],
        minValue,
        maxValue,
        description: `Confirmation chime: ${algorithm} sort complete.`,
      },
    },
  };
}

export function submitSortingPrediction(
  prevState: SortingState,
  prediction: 'swap' | 'no_swap'
): SortingOperationResult & { isCorrect: boolean } {
  if (prevState.phase !== 'awaiting_prediction' || !prevState.activeIndices) {
    return {
      isCorrect: false,
      state: prevState,
      event: {
        operationType: 'SORT_NO_SESSION',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'No step-by-step sort is currently active. Start bubble sort or insertion sort first.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: no active sort.',
        },
      },
    };
  }

  const [idxA, idxB] = prevState.activeIndices;
  const arr = [...prevState.array];
  const a = arr[idxA];
  const b = arr[idxB];
  const { minValue, maxValue } = getMinMax(arr);
  const shouldSwap = a > b;
  const expected: 'swap' | 'no_swap' = shouldSwap ? 'swap' : 'no_swap';

  if (prediction !== expected) {
    return {
      isCorrect: false,
      state: prevState,
      event: {
        operationType: 'SORT_PREDICTION_INCORRECT',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [`idx-${idxA}`, `idx-${idxB}`],
        spokenExplanation: `Not quite. ${a} is ${shouldSwap ? 'greater than' : 'less than or equal to'} ${b}, so they ${shouldSwap ? 'must swap' : 'do not swap'}. Comparing ${a} and ${b}. Should they swap or not swap?`,
        audioCue: {
          type: 'invalid',
          value: a,
          minValue,
          maxValue,
          description: `Warning tone: incorrect swap prediction for ${a} and ${b}.`,
        },
      },
    };
  }

  let swaps = prevState.swaps;
  if (shouldSwap) {
    [arr[idxA], arr[idxB]] = [arr[idxB], arr[idxA]];
    swaps += 1;
  }

  const actionText = shouldSwap ? `Swapped ${a} and ${b}.` : `Kept ${a} and ${b} in order.`;
  const cueType = shouldSwap ? 'swap' : 'compare';

  if (prevState.algorithm === 'bubble') {
    let nextI = prevState.i;
    let nextJ = prevState.j + 1;
    const sortedIndices = [...prevState.sortedIndices];

    if (nextJ >= arr.length - 1 - nextI) {
      sortedIndices.push(arr.length - 1 - nextI);
      nextI += 1;
      nextJ = 0;
    }

    if (nextI >= arr.length - 1) {
      const allSorted = arr.map((_, idx) => idx);
      const nextState: SortingState = {
        ...prevState,
        array: arr,
        i: nextI,
        j: nextJ,
        phase: 'sorted',
        swaps,
        activeIndices: null,
        sortedIndices: allSorted,
      };
      return {
        isCorrect: true,
        state: nextState,
        event: {
          operationType: 'SORT_COMPLETE',
          previousState: prevState,
          updatedState: nextState,
          affectedElements: allSorted.map((idx) => `idx-${idx}`),
          spokenExplanation: `Correct. ${actionText} Bubble sort is complete! Sorted array: ${arr.join(', ')}. Total comparisons: ${prevState.comparisons}. Total swaps: ${swaps}.`,
          audioCue: {
            type: 'found',
            value: arr[arr.length - 1],
            minValue,
            maxValue,
            description: 'Confirmation chime: bubble sort complete.',
          },
        },
      };
    }

    const nextA = arr[nextJ];
    const nextB = arr[nextJ + 1];
    const nextState: SortingState = {
      ...prevState,
      array: arr,
      i: nextI,
      j: nextJ,
      comparisons: prevState.comparisons + 1,
      swaps,
      activeIndices: [nextJ, nextJ + 1],
      sortedIndices,
    };

    return {
      isCorrect: true,
      state: nextState,
      event: {
        operationType: shouldSwap ? 'SORT_SWAP' : 'SORT_COMPARE',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: [`idx-${idxA}`, `idx-${idxB}`],
        spokenExplanation: `Correct. ${actionText} Next comparison: ${nextA} and ${nextB}. Should they swap or not swap?`,
        audioCue: {
          type: cueType,
          value: nextA,
          minValue,
          maxValue,
          description: shouldSwap
            ? `Swap transition tone for ${a} and ${b}.`
            : `Comparison tone for ${nextA} and ${nextB}.`,
        },
      },
    };
  }

  // Insertion sort step progression
  let nextI = prevState.i;
  let nextJ = prevState.j;

  if (shouldSwap && nextJ > 0) {
    nextJ -= 1;
  } else {
    nextI += 1;
    nextJ = nextI - 1;
  }

  if (nextI >= arr.length) {
    const allSorted = arr.map((_, idx) => idx);
    const nextState: SortingState = {
      ...prevState,
      array: arr,
      i: nextI,
      j: 0,
      phase: 'sorted',
      swaps,
      activeIndices: null,
      sortedIndices: allSorted,
    };
    return {
      isCorrect: true,
      state: nextState,
      event: {
        operationType: 'SORT_COMPLETE',
        previousState: prevState,
        updatedState: nextState,
        affectedElements: allSorted.map((idx) => `idx-${idx}`),
        spokenExplanation: `Correct. ${actionText} Insertion sort is complete! Sorted array: ${arr.join(', ')}. Total comparisons: ${prevState.comparisons}. Total swaps: ${swaps}.`,
        audioCue: {
          type: 'found',
          value: arr[arr.length - 1],
          minValue,
          maxValue,
          description: 'Confirmation chime: insertion sort complete.',
        },
      },
    };
  }

  const nextA = arr[nextJ];
  const nextB = arr[nextJ + 1];
  const sortedIndices = Array.from({ length: nextI }, (_, idx) => idx);
  const nextState: SortingState = {
    ...prevState,
    array: arr,
    i: nextI,
    j: nextJ,
    comparisons: prevState.comparisons + 1,
    swaps,
    activeIndices: [nextJ, nextJ + 1],
    sortedIndices,
  };

  return {
    isCorrect: true,
    state: nextState,
    event: {
      operationType: shouldSwap ? 'SORT_SWAP' : 'SORT_COMPARE',
      previousState: prevState,
      updatedState: nextState,
      affectedElements: [`idx-${idxA}`, `idx-${idxB}`],
      spokenExplanation: `Correct. ${actionText} Next comparison: ${nextA} and ${nextB}. Should ${nextB} swap left with ${nextA}, or stay?`,
      audioCue: {
        type: cueType,
        value: nextB,
        minValue,
        maxValue,
        description: shouldSwap
          ? `Swap transition tone for ${a} and ${b}.`
          : `Comparison tone for ${nextA} and ${nextB}.`,
      },
    },
  };
}

export function stepSorting(prevState: SortingState): SortingOperationResult {
  if (prevState.phase !== 'awaiting_prediction' || !prevState.activeIndices) {
    return {
      state: prevState,
      event: {
        operationType: 'SORT_STEP_UNAVAILABLE',
        previousState: prevState,
        updatedState: prevState,
        affectedElements: [],
        spokenExplanation: 'No active step-by-step sort to advance.',
        audioCue: {
          type: 'invalid',
          description: 'Warning tone: no active sort.',
        },
      },
    };
  }
  const [idxA, idxB] = prevState.activeIndices;
  const expected: 'swap' | 'no_swap' =
    prevState.array[idxA] > prevState.array[idxB] ? 'swap' : 'no_swap';
  return submitSortingPrediction(prevState, expected);
}
