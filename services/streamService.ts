import { StreamFeed } from '../types';
import * as THREE from 'three';

const VIDEO_W = 320;
const VIDEO_H = 240;
const MAX_FRAMES = 60; // How many frames to buffer for the time-slip effect

export const createSyntheticFeed = (id: string, index: number): StreamFeed => {
  const canvas = document.createElement('canvas');
  canvas.width = VIDEO_W;
  canvas.height = VIDEO_H;
  
  // Create filmstrip buffer
  const fsCanvas = document.createElement('canvas');
  fsCanvas.width = VIDEO_W * MAX_FRAMES;
  fsCanvas.height = VIDEO_H;
  const fsCtx = fsCanvas.getContext('2d', { willReadFrequently: true });

  const texture = new THREE.CanvasTexture(fsCanvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;

  return {
    id,
    label: `SIGNAL_LOST_${index + 1}`,
    type: 'synthetic',
    enabled: true,
    videoElement: canvas,
    filmstripCanvas: fsCanvas,
    filmstripCtx: fsCtx,
    texture,
    width: VIDEO_W,
    height: VIDEO_H,
    maxFrames: MAX_FRAMES,
    pointer: 0,
    metrics: { fps: 0, latency: 0, bufferFill: 0 }
  };
};

export const createCameraFeed = async (id: string, deviceId: string, label: string): Promise<StreamFeed> => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { 
        deviceId: { exact: deviceId },
        width: { ideal: VIDEO_W },
        height: { ideal: VIDEO_H },
        frameRate: { ideal: 30 }
      }
    });

    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();

    // Create filmstrip buffer
    const fsCanvas = document.createElement('canvas');
    fsCanvas.width = VIDEO_W * MAX_FRAMES;
    fsCanvas.height = VIDEO_H;
    const fsCtx = fsCanvas.getContext('2d', { willReadFrequently: true });

    // Initial fill to prevent black texture
    if (fsCtx) {
      fsCtx.fillStyle = '#110000';
      fsCtx.fillRect(0, 0, fsCanvas.width, fsCanvas.height);
    }

    const texture = new THREE.CanvasTexture(fsCanvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.colorSpace = THREE.SRGBColorSpace;

    return {
      id,
      label: label.substring(0, 12).toUpperCase(),
      type: 'camera',
      enabled: true,
      videoElement: video,
      filmstripCanvas: fsCanvas,
      filmstripCtx: fsCtx,
      texture,
      width: VIDEO_W,
      height: VIDEO_H,
      maxFrames: MAX_FRAMES,
      pointer: 0,
      metrics: { fps: 0, latency: 0, bufferFill: 0 }
    };
  } catch (err) {
    console.error("Camera access failed", err);
    return createSyntheticFeed(id, 99);
  }
};

export const updateFeedBuffers = (feeds: StreamFeed[], delta: number, now: number) => {
  feeds.forEach(feed => {
    if (!feed.enabled || !feed.filmstripCtx) return;

    if (feed.type === 'synthetic') {
      const canvasEl = feed.videoElement as HTMLCanvasElement;
      // Synthetics are always canvas, context should be available
      const ctx = canvasEl.getContext('2d');
      if (ctx) {
        // Draw TV Static / Horror noise
        const w = feed.width;
        const h = feed.height;
        const imgData = ctx.createImageData(w, h);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
          const val = Math.random() * 255;
          const redBias = Math.random() > 0.98 ? 200 : 0; // Random red pixels
          data[i] = Math.min(255, val + redBias);     // R
          data[i + 1] = val * 0.8; // G (desaturated)
          data[i + 2] = val * 0.8; // B
          data[i + 3] = 255;
        }
        ctx.putImageData(imgData, 0, 0);
        
        // Occasional text flash
        if (Math.random() > 0.95) {
            ctx.fillStyle = "red";
            ctx.font = "20px monospace";
            ctx.fillText("NO SIGNAL", Math.random() * w, Math.random() * h);
        }
      }
    } else if (feed.type === 'camera') {
        // Ensure video is actually ready to render
        const videoEl = feed.videoElement as HTMLVideoElement;
        // Check if video has enough data to play. 2 is HAVE_CURRENT_DATA
        if (!videoEl || videoEl.readyState < 2) { 
            return;
        }
    }

    // Draw current frame into the filmstrip buffer
    const frameW = feed.width;
    const destX = feed.pointer * frameW;
    
    // Safety check for source size
    try {
        feed.filmstripCtx.drawImage(feed.videoElement, destX, 0, frameW, feed.height);
    } catch (e) {
        // Silent catch to prevent loop crash on weird video states or during resize/init
        return;
    }
    
    // Update pointer
    feed.pointer = (feed.pointer + 1) % feed.maxFrames;
    
    // Mark texture for update
    if (feed.texture) {
        feed.texture.needsUpdate = true;
    }

    // Update fake metrics
    if (feed.metrics) {
        feed.metrics.fps = Math.round(1 / (delta || 0.016));
        feed.metrics.bufferFill = feed.pointer / feed.maxFrames;
    }
  });
};