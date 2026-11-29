import type { PointerEvent } from 'react';
import { describePosition, type BoundaryWaypoint } from '../spatial/geometry';
import type {
  NormalizedPoint,
  SpatialObject,
  SpatialScene,
} from '../types/spatial';

interface SpatialCanvasProps {
  scene: SpatialScene;
  cursor: NormalizedPoint;
  selectedObjectId: string | null;
  boundaryTrace: {
    objectId: string;
    waypointIndex: number;
    waypoints: BoundaryWaypoint[];
  } | null;
  eyesFreeMode: boolean;
  onExplorePoint: (point: NormalizedPoint) => void;
  onMoveStep: (direction: 'left' | 'right' | 'up' | 'down') => void;
  onSelectObject: (objectId: string) => void;
}

function renderObjectShape(
  obj: SpatialObject,
  isSelected: boolean,
  width: number,
  height: number
) {
  const stroke = isSelected ? '#fbbf24' : '#38bdf8';
  const fill = isSelected ? 'rgba(251, 191, 36, 0.22)' : 'rgba(56, 189, 248, 0.14)';
  const strokeWidth = isSelected ? 3 : 2;

  if (obj.shape === 'circle') {
    return (
      <ellipse
        cx={obj.center.x * width}
        cy={obj.center.y * height}
        rx={(obj.bounds.width * width) / 2}
        ry={(obj.bounds.height * height) / 2}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }

  if (obj.shape === 'curve') {
    const x = obj.bounds.x * width;
    const y = obj.bounds.y * height;
    const w = obj.bounds.width * width;
    const h = obj.bounds.height * height;
    const d = `M ${x} ${y + h} Q ${x + w / 2} ${y - h * 0.45} ${x + w} ${y + h}`;
    return (
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth + 2}
        strokeLinecap="round"
      />
    );
  }

  if (obj.vertices && obj.vertices.length >= 3) {
    const pts = obj.vertices.map((v) => `${v.x * width},${v.y * height}`).join(' ');
    return (
      <polygon
        points={pts}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }

  return (
    <rect
      x={obj.bounds.x * width}
      y={obj.bounds.y * height}
      width={obj.bounds.width * width}
      height={obj.bounds.height * height}
      rx={4}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
  );
}

export function SpatialCanvas({
  scene,
  cursor,
  selectedObjectId,
  boundaryTrace,
  eyesFreeMode,
  onExplorePoint,
  onMoveStep,
  onSelectObject,
}: SpatialCanvasProps) {
  if (eyesFreeMode) {
    return (
      <section className="surface" aria-label="Nonvisual Spatial Exploration">
        <h2>Eyes-Free Spatial Explorer: {scene.title}</h2>
        <p className="meta-line">
          Current cursor: {describePosition(cursor)} (x: {Math.round(cursor.x * 100)}%, y:{' '}
          {Math.round(cursor.y * 100)}%). Visual canvas hidden; operating on the exact same scene model.
        </p>
        <h3>Objects in this scene</h3>
        <ul className="object-list">
          {scene.objects.map((obj) => (
            <li key={obj.id}>
              <button
                type="button"
                className={`btn ${selectedObjectId === obj.id ? 'btn-active' : ''}`}
                onClick={() => onSelectObject(obj.id)}
              >
                {obj.label} ({obj.shape})
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const width = 640;
  const height = 400;

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    onExplorePoint({ x, y });
  };

  return (
    <section className="surface" aria-label="Spatial Exploration Canvas">
      <div className="row-wrap" style={{ justifyContent: 'space-between', marginBottom: '0.6rem' }}>
        <h2 style={{ margin: 0 }}>{scene.title}</h2>
        <span className="meta-line" style={{ margin: 0 }}>
          Cursor: {describePosition(cursor)}
        </span>
      </div>

      <div className="canvas-frame">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          role="application"
          tabIndex={0}
          aria-label={`Interactive spatial canvas for ${scene.title}. Use Arrow keys to move exploration cursor, or click/touch any region.`}
          onPointerDown={handlePointer}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onMoveStep('left');
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              onMoveStep('right');
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              onMoveStep('up');
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              onMoveStep('down');
            }
          }}
        >
          <title>{scene.title} Spatial Scene</title>
          {/* Subtle coordinate grid */}
          <line x1={width / 2} y1={0} x2={width / 2} y2={height} stroke="#1e293b" strokeWidth={1} />
          <line x1={0} y1={height / 2} x2={width} y2={height / 2} stroke="#1e293b" strokeWidth={1} />

          {scene.objects.map((obj) => {
            const isSelected = selectedObjectId === obj.id;
            return (
              <g key={obj.id}>
                {renderObjectShape(obj, isSelected, width, height)}
                <text
                  x={obj.center.x * width}
                  y={obj.center.y * height + 5}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="700"
                  fill="#f8fafc"
                  pointerEvents="none"
                >
                  {obj.label}
                </text>
              </g>
            );
          })}

          {boundaryTrace &&
            boundaryTrace.waypoints.map((wp, idx) => (
              <circle
                key={`${wp.label}-${idx}`}
                cx={wp.point.x * width}
                cy={wp.point.y * height}
                r={idx === boundaryTrace.waypointIndex ? 6 : 3}
                fill={wp.isCorner ? '#fbbf24' : '#34d399'}
                opacity={idx === boundaryTrace.waypointIndex ? 1 : 0.6}
              />
            ))}

          {/* Active exploration cursor */}
          <circle
            cx={cursor.x * width}
            cy={cursor.y * height}
            r={14}
            fill="none"
            stroke="#fbbf24"
            strokeWidth={2.5}
            strokeDasharray="4 3"
          />
        </svg>
      </div>

      <ul className="object-list" aria-label="Quick object selection">
        {scene.objects.map((obj) => (
          <li key={obj.id}>
            <button
              type="button"
              className={`btn ${selectedObjectId === obj.id ? 'btn-active' : ''}`}
              onClick={() => onSelectObject(obj.id)}
            >
              {obj.label}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
