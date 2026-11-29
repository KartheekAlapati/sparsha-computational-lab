import type {
  BoundingBox,
  NormalizedPoint,
  SpatialObject,
  SpatialRelationship,
  SpatialScene,
} from '../types/spatial';

export interface BoundaryWaypoint {
  point: NormalizedPoint;
  isCorner: boolean;
  label: string;
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function distanceBetweenPoints(a: NormalizedPoint, b: NormalizedPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function computeArea(obj: SpatialObject): number {
  if (obj.shape === 'circle') {
    const r = Math.min(obj.bounds.width, obj.bounds.height) / 2;
    return Math.PI * r * r;
  }
  if (obj.shape === 'triangle' && obj.vertices && obj.vertices.length === 3) {
    const [p1, p2, p3] = obj.vertices;
    return Math.abs(
      (p1.x * (p2.y - p3.y) + p2.x * (p3.y - p1.y) + p3.x * (p1.y - p2.y)) / 2
    );
  }
  return obj.bounds.width * obj.bounds.height;
}

function pointInPolygon(point: NormalizedPoint, vertices: NormalizedPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const xi = vertices[i].x;
    const yi = vertices[i].y;
    const xj = vertices[j].x;
    const yj = vertices[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInObject(point: NormalizedPoint, obj: SpatialObject): boolean {
  if (obj.shape === 'circle') {
    const rx = obj.bounds.width / 2;
    const ry = obj.bounds.height / 2;
    if (rx <= 0 || ry <= 0) return false;
    const normX = (point.x - obj.center.x) / rx;
    const normY = (point.y - obj.center.y) / ry;
    return normX * normX + normY * normY <= 1.0001;
  }
  if (obj.vertices && obj.vertices.length >= 3) {
    return pointInPolygon(point, obj.vertices);
  }
  const { x, y, width, height } = obj.bounds;
  return point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height;
}

export function findObjectAtPoint(
  point: NormalizedPoint,
  objects: SpatialObject[]
): SpatialObject | null {
  // Prefer smaller/innermost objects when overlapping
  const hits = objects.filter((obj) => pointInObject(point, obj));
  if (hits.length === 0) return null;
  hits.sort((a, b) => computeArea(a) - computeArea(b));
  return hits[0];
}

export function describePosition(point: NormalizedPoint): string {
  const horiz =
    point.x < 0.34 ? 'left' : point.x > 0.66 ? 'right' : 'centre';
  const vert =
    point.y < 0.34 ? 'upper' : point.y > 0.66 ? 'lower' : 'middle';

  if (horiz === 'centre' && vert === 'middle') {
    return 'near the centre of the scene';
  }
  if (vert === 'middle') {
    return `on the ${horiz} side of the scene`;
  }
  if (horiz === 'centre') {
    return vert === 'upper' ? 'near the top centre of the scene' : 'near the bottom centre of the scene';
  }
  return `in the ${vert} ${horiz} of the scene`;
}

export function describeRelativeSize(obj: SpatialObject, scene: SpatialScene): string {
  const area = computeArea(obj);
  const pct = Math.round(area * 100);
  const areas = scene.objects.map((o) => computeArea(o));
  const maxArea = Math.max(...areas, area);
  const minArea = Math.min(...areas, area);

  if (scene.objects.length > 1 && Math.abs(area - maxArea) < 1e-6) {
    return `large (largest object in this scene, covering roughly ${pct}% of the canvas)`;
  }
  if (scene.objects.length > 1 && Math.abs(area - minArea) < 1e-6) {
    return `small (smallest object in this scene, covering roughly ${pct}% of the canvas)`;
  }
  if (area >= 0.14) return `large (covering roughly ${pct}% of the canvas)`;
  if (area >= 0.05) return `medium-sized (covering roughly ${pct}% of the canvas)`;
  return `compact (covering roughly ${pct}% of the canvas)`;
}

export function computeObjectRelationships(
  subject: SpatialObject,
  allObjects: SpatialObject[]
): SpatialRelationship[] {
  const relationships: SpatialRelationship[] = [];
  for (const target of allObjects) {
    if (target.id === subject.id) continue;
    const dx = target.center.x - subject.center.x;
    const dy = target.center.y - subject.center.y;

    if (dx < -0.08 && Math.abs(dy) < 0.35) {
      relationships.push({
        subjectId: target.id,
        subjectLabel: target.label,
        relation: 'left-of',
        targetId: subject.id,
        targetLabel: subject.label,
      });
    }
    if (dx > 0.08 && Math.abs(dy) < 0.35) {
      relationships.push({
        subjectId: target.id,
        subjectLabel: target.label,
        relation: 'right-of',
        targetId: subject.id,
        targetLabel: subject.label,
      });
    }
    if (dy < -0.08 && Math.abs(dx) < 0.35) {
      relationships.push({
        subjectId: target.id,
        subjectLabel: target.label,
        relation: 'above',
        targetId: subject.id,
        targetLabel: subject.label,
      });
    }
    if (dy > 0.08 && Math.abs(dx) < 0.35) {
      relationships.push({
        subjectId: target.id,
        subjectLabel: target.label,
        relation: 'below',
        targetId: subject.id,
        targetLabel: subject.label,
      });
    }
    if (Math.hypot(dx, dy) <= 0.32) {
      relationships.push({
        subjectId: target.id,
        subjectLabel: target.label,
        relation: 'near',
        targetId: subject.id,
        targetLabel: subject.label,
      });
    }
  }
  return relationships;
}

export function findObjectsInDirection(
  fromPoint: NormalizedPoint,
  fromId: string | null,
  direction: 'left' | 'right' | 'up' | 'down',
  allObjects: SpatialObject[]
): SpatialObject[] {
  const candidates = allObjects.filter((obj) => {
    if (obj.id === fromId) return false;
    const dx = obj.center.x - fromPoint.x;
    const dy = obj.center.y - fromPoint.y;
    switch (direction) {
      case 'left':
        return dx < -0.06 && Math.abs(dy) <= Math.max(0.28, Math.abs(dx) * 1.2);
      case 'right':
        return dx > 0.06 && Math.abs(dy) <= Math.max(0.28, Math.abs(dx) * 1.2);
      case 'up':
        return dy < -0.06 && Math.abs(dx) <= Math.max(0.28, Math.abs(dy) * 1.2);
      case 'down':
        return dy > 0.06 && Math.abs(dx) <= Math.max(0.28, Math.abs(dy) * 1.2);
    }
  });

  candidates.sort(
    (a, b) => distanceBetweenPoints(fromPoint, a.center) - distanceBetweenPoints(fromPoint, b.center)
  );
  return candidates;
}

export function findNearbyObjects(
  fromPoint: NormalizedPoint,
  excludeId: string | null,
  allObjects: SpatialObject[],
  maxDistance = 0.42
): SpatialObject[] {
  return allObjects
    .filter((o) => o.id !== excludeId && distanceBetweenPoints(fromPoint, o.center) <= maxDistance)
    .sort(
      (a, b) =>
        distanceBetweenPoints(fromPoint, a.center) - distanceBetweenPoints(fromPoint, b.center)
    );
}

export function getBoundaryWaypoints(obj: SpatialObject): BoundaryWaypoint[] {
  if (obj.shape === 'circle') {
    const rx = obj.bounds.width / 2;
    const ry = obj.bounds.height / 2;
    const labels = [
      'top edge',
      'upper-right curve',
      'right edge',
      'lower-right curve',
      'bottom edge',
      'lower-left curve',
      'left edge',
      'upper-left curve',
    ];
    return labels.map((label, idx) => {
      const angle = -Math.PI / 2 + (idx * Math.PI) / 4;
      return {
        point: {
          x: clamp01(obj.center.x + Math.cos(angle) * rx),
          y: clamp01(obj.center.y + Math.sin(angle) * ry),
        },
        isCorner: false,
        label,
      };
    });
  }

  if (obj.shape === 'curve') {
    const { x, y, width, height } = obj.bounds;
    const pts: NormalizedPoint[] = [
      { x, y: y + height },
      { x: x + width * 0.25, y: y + height * 0.25 },
      { x: x + width * 0.5, y },
      { x: x + width * 0.75, y: y + height * 0.25 },
      { x: x + width, y: y + height },
    ];
    return pts.map((point, idx) => ({
      point,
      isCorner: idx === 0 || idx === pts.length - 1,
      label:
        idx === 0
          ? 'left base endpoint'
          : idx === pts.length - 1
            ? 'right base endpoint'
            : idx === 2
              ? 'arch peak'
              : `curve segment ${idx}`,
    }));
  }

  const vertices: NormalizedPoint[] =
    obj.vertices && obj.vertices.length >= 3
      ? obj.vertices
      : [
          { x: obj.bounds.x, y: obj.bounds.y },
          { x: obj.bounds.x + obj.bounds.width, y: obj.bounds.y },
          { x: obj.bounds.x + obj.bounds.width, y: obj.bounds.y + obj.bounds.height },
          { x: obj.bounds.x, y: obj.bounds.y + obj.bounds.height },
        ];

  const waypoints: BoundaryWaypoint[] = [];
  for (let i = 0; i < vertices.length; i++) {
    const curr = vertices[i];
    const next = vertices[(i + 1) % vertices.length];
    waypoints.push({
      point: curr,
      isCorner: true,
      label: `corner ${i + 1}`,
    });
    waypoints.push({
      point: {
        x: (curr.x + next.x) / 2,
        y: (curr.y + next.y) / 2,
      },
      isCorner: false,
      label: `edge ${i + 1} midpoint`,
    });
  }
  return waypoints;
}

export function compareObjects(a: SpatialObject, b: SpatialObject, scene: SpatialScene): string {
  const areaA = computeArea(a);
  const areaB = computeArea(b);
  const ratio = areaB > 0 ? areaA / areaB : 1;

  let sizeComparison = `${a.label} and ${b.label} are roughly the same size`;
  if (ratio > 1.18) {
    sizeComparison = `${a.label} is larger than ${b.label} (about ${ratio.toFixed(1)} times its area)`;
  } else if (ratio < 0.85) {
    const inv = areaA > 0 ? areaB / areaA : 1;
    sizeComparison = `${a.label} is smaller than ${b.label} (${b.label} is about ${inv.toFixed(1)} times larger)`;
  }

  const dx = b.center.x - a.center.x;
  const dy = b.center.y - a.center.y;
  const relParts: string[] = [];
  if (dx > 0.08) relParts.push('to the right of');
  else if (dx < -0.08) relParts.push('to the left of');
  if (dy > 0.08) relParts.push('below');
  else if (dy < -0.08) relParts.push('above');

  const relText =
    relParts.length > 0
      ? `${b.label} is ${relParts.join(' and ')} ${a.label}`
      : `${b.label} is close to ${a.label}`;

  return `${sizeComparison}. Spatially, ${relText}. (${describeRelativeSize(a, scene)}.)`;
}

function boundsFromVertices(vertices: NormalizedPoint[]): BoundingBox {
  const xs = vertices.map((v) => v.x);
  const ys = vertices.map((v) => v.y);
  const minX = clamp01(Math.min(...xs));
  const maxX = clamp01(Math.max(...xs));
  const minY = clamp01(Math.min(...ys));
  const maxY = clamp01(Math.max(...ys));
  return {
    x: minX,
    y: minY,
    width: Math.max(0.04, maxX - minX),
    height: Math.max(0.04, maxY - minY),
  };
}

export function rotateSpatialObject(obj: SpatialObject, deltaDeg: number): SpatialObject {
  const currentRot = obj.rotationDeg ?? 0;
  const nextRot = (currentRot + deltaDeg + 360) % 360;
  if (obj.shape === 'circle') {
    return { ...obj, rotationDeg: nextRot };
  }

  const baseVertices: NormalizedPoint[] =
    obj.vertices && obj.vertices.length >= 3
      ? obj.vertices
      : [
          { x: obj.bounds.x, y: obj.bounds.y },
          { x: obj.bounds.x + obj.bounds.width, y: obj.bounds.y },
          { x: obj.bounds.x + obj.bounds.width, y: obj.bounds.y + obj.bounds.height },
          { x: obj.bounds.x, y: obj.bounds.y + obj.bounds.height },
        ];

  const rad = (deltaDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const rotated = baseVertices.map((v) => {
    const dx = v.x - obj.center.x;
    const dy = v.y - obj.center.y;
    return {
      x: clamp01(obj.center.x + dx * cos - dy * sin),
      y: clamp01(obj.center.y + dx * sin + dy * cos),
    };
  });

  return {
    ...obj,
    vertices: rotated,
    bounds: boundsFromVertices(rotated),
    rotationDeg: nextRot,
  };
}

export function moveSpatialObject(
  obj: SpatialObject,
  dx: number,
  dy: number
): SpatialObject {
  const nextCenter = {
    x: clamp01(obj.center.x + dx),
    y: clamp01(obj.center.y + dy),
  };
  const actualDx = nextCenter.x - obj.center.x;
  const actualDy = nextCenter.y - obj.center.y;

  const nextBounds: BoundingBox = {
    x: clamp01(obj.bounds.x + actualDx),
    y: clamp01(obj.bounds.y + actualDy),
    width: obj.bounds.width,
    height: obj.bounds.height,
  };

  const nextVertices = obj.vertices?.map((v) => ({
    x: clamp01(v.x + actualDx),
    y: clamp01(v.y + actualDy),
  }));

  return {
    ...obj,
    center: nextCenter,
    bounds: nextBounds,
    vertices: nextVertices,
  };
}
