import type { BSTState } from '../engine/bst';
import type { LinkedListState } from '../engine/linkedList';
import type { SortingState } from '../engine/sorting';
import type { LabType } from '../types/runtime';

interface AlgorithmVisualizerProps {
  activeLab: LabType;
  bstState: BSTState;
  sortingState: SortingState;
  linkedListState: LinkedListState;
  eyesFreeMode: boolean;
}

interface PositionedNode {
  id: string;
  value: number;
  x: number;
  y: number;
  leftId: string | null;
  rightId: string | null;
}

function layoutBST(state: BSTState): PositionedNode[] {
  if (!state.rootId) return [];
  const result: PositionedNode[] = [];
  let orderIndex = 0;

  const walk = (id: string | null, depth: number) => {
    if (!id) return;
    const node = state.nodes[id];
    if (!node) return;
    walk(node.leftId, depth + 1);
    const x = 40 + orderIndex * 54;
    const y = 36 + depth * 64;
    orderIndex += 1;
    result.push({
      id: node.id,
      value: node.value,
      x,
      y,
      leftId: node.leftId,
      rightId: node.rightId,
    });
    walk(node.rightId, depth + 1);
  };

  walk(state.rootId, 0);
  return result;
}

export function AlgorithmVisualizer({
  activeLab,
  bstState,
  sortingState,
  linkedListState,
  eyesFreeMode,
}: AlgorithmVisualizerProps) {
  if (eyesFreeMode) {
    return (
      <section className="panel" aria-label="Eyes-Free Mode Active">
        <h2>Visual Representation Hidden (Eyes-Free Mode)</h2>
        <p>
          Eyes-Free Mode is active. Visual diagrams are hidden while full voice, audio cue,
          keyboard, and screen-reader execution remain active.
        </p>
      </section>
    );
  }

  if (activeLab === 'bst') {
    const positioned = layoutBST(bstState);
    const byId = new Map(positioned.map((n) => [n.id, n]));
    const width = Math.max(360, positioned.length * 54 + 40);
    const maxY = positioned.reduce((acc, n) => Math.max(acc, n.y), 40);
    const height = Math.max(180, maxY + 46);

    return (
      <section className="panel" aria-label="Binary Search Tree Visualization">
        <h2>Binary Search Tree Visualization (Sighted Collaborator View)</h2>
        {positioned.length === 0 ? (
          <p>No tree nodes yet. Say or type: &ldquo;Create a tree with 50, 30, 70, 20, 40, 60, 80&rdquo;.</p>
        ) : (
          <div className="viz-container">
            <svg
              width={width}
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`Binary search tree with ${positioned.length} nodes`}
            >
              <title>Binary Search Tree Diagram</title>
              {positioned.map((node) => {
                const left = node.leftId ? byId.get(node.leftId) : null;
                const right = node.rightId ? byId.get(node.rightId) : null;
                return (
                  <g key={`edges-${node.id}`}>
                    {left && (
                      <line
                        x1={node.x}
                        y1={node.y}
                        x2={left.x}
                        y2={left.y}
                        stroke="currentColor"
                        strokeWidth={2}
                      />
                    )}
                    {right && (
                      <line
                        x1={node.x}
                        y1={node.y}
                        x2={right.x}
                        y2={right.y}
                        stroke="currentColor"
                        strokeWidth={2}
                      />
                    )}
                  </g>
                );
              })}
              {positioned.map((node) => {
                const isCurrent = bstState.currentId === node.id;
                const isTarget =
                  bstState.searchSession?.status === 'found' &&
                  bstState.searchSession.currentId === node.id;
                return (
                  <g key={node.id}>
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={20}
                      fill={isTarget ? 'var(--success)' : isCurrent ? 'var(--accent)' : 'var(--bg-surface)'}
                      stroke="currentColor"
                      strokeWidth={isCurrent ? 3 : 2}
                    />
                    <text
                      x={node.x}
                      y={node.y + 5}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="700"
                      fill={isCurrent || isTarget ? 'var(--accent-text)' : 'var(--text-primary)'}
                    >
                      {node.value}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>
    );
  }

  if (activeLab === 'sorting') {
    const maxVal = sortingState.array.length > 0 ? Math.max(...sortingState.array, 1) : 1;
    return (
      <section className="panel" aria-label="Sorting Array Visualization">
        <h2>Sorting Array Visualization (Sighted Collaborator View)</h2>
        {sortingState.array.length === 0 ? (
          <p>No array yet. Say or type: &ldquo;Array lo five, two, four, one pettu&rdquo;.</p>
        ) : (
          <div className="viz-container">
            <div className="array-bars" role="list" aria-label="Array elements">
              {sortingState.array.map((val, idx) => {
                const isActive =
                  sortingState.activeIndices !== null &&
                  (sortingState.activeIndices[0] === idx || sortingState.activeIndices[1] === idx);
                const isSorted = sortingState.sortedIndices.includes(idx);
                const barHeight = Math.max(24, Math.round((Math.abs(val) / maxVal) * 110));
                return (
                  <div key={`${idx}-${val}`} className="array-bar-item" role="listitem">
                    <span>{val}</span>
                    <div
                      className={`array-bar ${isActive ? 'array-bar-active' : isSorted ? 'array-bar-sorted' : ''}`}
                      style={{ height: `${barHeight}px` }}
                    />
                    <span className="badge">[{idx}]</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    );
  }

  // Linked list visualization
  const listNodes: { id: string; value: number; isCurrent: boolean }[] = [];
  let cur = linkedListState.headId;
  while (cur) {
    const node = linkedListState.nodes[cur];
    if (!node) break;
    listNodes.push({
      id: node.id,
      value: node.value,
      isCurrent: linkedListState.currentId === node.id,
    });
    cur = node.nextId;
  }

  return (
    <section className="panel" aria-label="Linked List Visualization">
      <h2>Linked List Visualization (Sighted Collaborator View)</h2>
      {listNodes.length === 0 ? (
        <p>No nodes yet. Say or type: &ldquo;Create list with 10, 20, 30&rdquo;.</p>
      ) : (
        <div className="viz-container">
          <div className="ll-chain" role="list" aria-label="Linked list nodes">
            {listNodes.map((n, idx) => (
              <div key={n.id} className="row-wrap" role="listitem">
                <div className={`ll-node ${n.isCurrent ? 'll-node-current' : ''}`}>
                  {n.value}
                  {idx === 0 ? ' (Head)' : ''}
                  {idx === listNodes.length - 1 ? ' (Tail)' : ''}
                </div>
                <span aria-hidden="true">&rarr;</span>
              </div>
            ))}
            <span className="badge">null</span>
          </div>
        </div>
      )}
    </section>
  );
}
