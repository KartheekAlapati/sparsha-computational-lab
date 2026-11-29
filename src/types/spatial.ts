export type ExperienceMode = 'explore-scene' | 'experience-shapes' | 'spatial-discovery';

export type ShapeKind = 'circle' | 'rectangle' | 'triangle' | 'curve' | 'polygon';

export interface NormalizedPoint {
  x: number; // 0 (left) to 1 (right)
  y: number; // 0 (top) to 1 (bottom)
}

export interface BoundingBox {
  x: number; // top-left x in [0, 1]
  y: number; // top-left y in [0, 1]
  width: number;
  height: number;
}

export interface SpatialObject {
  id: string;
  label: string;
  shape: ShapeKind;
  bounds: BoundingBox;
  center: NormalizedPoint;
  vertices?: NormalizedPoint[];
  rotationDeg?: number;
  confidence: number;
  source: 'curated-scene' | 'user-canvas';
  description: string;
}

export type SpatialRelationType =
  | 'left-of'
  | 'right-of'
  | 'above'
  | 'below'
  | 'near'
  | 'inside';

export interface SpatialRelationship {
  subjectId: string;
  subjectLabel: string;
  relation: SpatialRelationType;
  targetId: string;
  targetLabel: string;
}

export interface DiscoveryChallenge {
  prompt: string;
  targetObjectId: string;
  hint: string;
}

export type SceneCategory =
  | 'living-room'
  | 'geometric'
  | 'classroom'
  | 'floor-plan'
  | 'everyday';

export interface SpatialScene {
  id: string;
  title: string;
  category: SceneCategory;
  summary: string;
  objects: SpatialObject[];
  discoveryChallenge: DiscoveryChallenge;
  sourceNote: string;
}

export type VoiceState =
  | 'Idle'
  | 'Listening'
  | 'Processing'
  | 'Clarification'
  | 'Feedback';

export type SensoryCueKind =
  | 'enter-object'
  | 'exit-object'
  | 'boundary-step'
  | 'corner'
  | 'direction'
  | 'discovery-success'
  | 'clarification'
  | 'position';

export interface SensoryCue {
  kind: SensoryCueKind;
  point: NormalizedPoint;
  description: string;
  vibrateMs?: number[];
}

export interface SensorySettings {
  volume: number; // 0..1
  speechRate: number; // 0.6..1.8
  audioIntensity: number; // 0..1
  explorationSpeed: number; // 0.5..2.0
  monoMode: boolean;
  vibrationEnabled: boolean;
  screenReaderMode: boolean;
}

export interface AccessibilitySettings {
  eyesFreeMode: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  textScale: 100 | 125 | 150 | 175;
}
