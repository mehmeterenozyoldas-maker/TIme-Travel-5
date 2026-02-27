import * as THREE from 'three';

export interface FeedMetrics {
  fps: number;
  latency: number;
  bufferFill: number;
}

export interface StreamFeed {
  id: string;
  label: string;
  type: 'camera' | 'synthetic';
  enabled: boolean;
  videoElement: HTMLVideoElement | HTMLCanvasElement;
  filmstripCanvas: HTMLCanvasElement; // The long strip for time buffering
  filmstripCtx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture | null;
  width: number;
  height: number;
  maxFrames: number;
  pointer: number; // Current write position
  metrics: FeedMetrics;
}

export enum LayoutType {
  CYLINDER = 'CYLINDER',
  SPHERE = 'SPHERE',
  CHAOS = 'CHAOS',
  TUNNEL = 'TUNNEL',
  SPIRAL = 'SPIRAL'
}

export interface AppConfig {
  layout: LayoutType;
  distortion: number;
  staticNoise: number;
  timeOffset: number; // 0 to 1
  jumpProbability: number;
  rgbShift: number;
  colorGrade: string; // Hex for tint
}
