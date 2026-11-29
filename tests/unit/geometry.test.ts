import { describe, expect, it } from 'vitest';
import { mapHorizontalToPan, mapVerticalToPitch } from '../../src/audio/sensoryEngine';
import {
  computeObjectRelationships,
  findObjectsInDirection,
  getBoundaryWaypoints,
  moveSpatialObject,
  pointInObject,
  rotateSpatialObject,
} from '../../src/spatial/geometry';
import { getSceneById } from '../../src/spatial/scenes';

describe('Spatial Geometry & Sensory Mapping', () => {
  it('detects points inside circles, rectangles, and triangles accurately', () => {
    const geo = getSceneById('geometric');
    const circle = geo.objects.find((o) => o.id === 'circle')!;
    const rect = geo.objects.find((o) => o.id === 'rectangle')!;
    const tri = geo.objects.find((o) => o.id === 'triangle')!;

    expect(pointInObject(circle.center, circle)).toBe(true);
    expect(pointInObject({ x: 0.9, y: 0.9 }, circle)).toBe(false);

    expect(pointInObject(rect.center, rect)).toBe(true);
    expect(pointInObject({ x: 0.5, y: 0.1 }, rect)).toBe(false);

    expect(pointInObject(tri.center, tri)).toBe(true);
    expect(pointInObject({ x: 0.1, y: 0.1 }, tri)).toBe(false);
  });

  it('computes directional relationships from actual coordinates', () => {
    const living = getSceneById('living-room');
    const table = living.objects.find((o) => o.id === 'table')!;

    const leftObjs = findObjectsInDirection(table.center, table.id, 'left', living.objects);
    expect(leftObjs[0]?.id).toBe('chair');

    const upObjs = findObjectsInDirection(table.center, table.id, 'up', living.objects);
    expect(upObjs[0]?.id).toBe('window');

    const rels = computeObjectRelationships(table, living.objects);
    expect(rels.some((r) => r.subjectId === 'chair' && r.relation === 'left-of')).toBe(true);
    expect(rels.some((r) => r.subjectId === 'window' && r.relation === 'above')).toBe(true);
  });

  it('generates boundary waypoints with corners for polygons and smooth points for circles', () => {
    const geo = getSceneById('geometric');
    const circle = geo.objects.find((o) => o.id === 'circle')!;
    const tri = geo.objects.find((o) => o.id === 'triangle')!;

    const circleWp = getBoundaryWaypoints(circle);
    expect(circleWp.every((w) => !w.isCorner)).toBe(true);

    const triWp = getBoundaryWaypoints(tri);
    expect(triWp.filter((w) => w.isCorner)).toHaveLength(3);
  });

  it('rotates and moves shapes deterministically', () => {
    const geo = getSceneById('geometric');
    const tri = geo.objects.find((o) => o.id === 'triangle')!;
    const rotated = rotateSpatialObject(tri, 45);
    expect(rotated.rotationDeg).toBe(45);
    expect(rotated.vertices).toHaveLength(3);

    const moved = moveSpatialObject(tri, 0.1, 0.1);
    expect(moved.center.x).toBeCloseTo(tri.center.x + 0.1, 5);
    expect(moved.center.y).toBeCloseTo(tri.center.y + 0.1, 5);
  });

  it('maps horizontal position to stereo pan (and mono 0) and vertical position to bounded pitch', () => {
    expect(mapHorizontalToPan(0, false)).toBe(-0.85);
    expect(mapHorizontalToPan(1, false)).toBe(0.85);
    expect(mapHorizontalToPan(0.1, true)).toBe(0);

    expect(mapVerticalToPitch(0)).toBe(620);
    expect(mapVerticalToPitch(1)).toBe(220);
  });
});
