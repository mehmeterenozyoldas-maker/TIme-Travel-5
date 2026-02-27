import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { StreamFeed } from '../types';

// Horror Shader
const vertexShader = `
  varying vec2 vUv;
  varying float vDistort;
  uniform float uTime;
  uniform float uDistortion;
  uniform float uSpeed;

  // Simple noise function
  float rand(vec2 co){
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
  }

  void main() {
    vUv = uv;
    
    // Breathing/Pulse effect
    float noise = rand(uv + uTime);
    float pulse = sin(uTime * uSpeed) * 0.05;
    
    vec3 pos = position;
    
    // Glitch displacement
    if (rand(vec2(uTime, 0.0)) > 0.95) {
       pos.x += (rand(vec2(uTime, pos.y)) - 0.5) * uDistortion * 20.0;
    }
    
    pos += normal * (pulse + noise * uDistortion * 5.0);
    
    vDistort = noise;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragmentShader = `
  uniform sampler2D uTexture;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uTint;
  uniform float uFrameCount; // Total frames in strip
  uniform float uPointer;    // Current write head (0 to 1)
  uniform float uTimeOffset; // User controlled scrub (0 to 1)
  
  varying vec2 vUv;
  varying float vDistort;

  void main() {
    vec2 uv = vUv;
    
    // Calculate which frame to show from the filmstrip
    // uTimeOffset 1.0 = Live (uPointer), 0.0 = Oldest
    
    // We want to map UV.x (0..1) to a small slice of the big texture
    // The width of one frame in UV space is 1.0 / uFrameCount
    float frameWidth = 1.0 / uFrameCount;
    
    // Calculate the target frame index
    float currentFrame = floor(uPointer * uFrameCount);
    float offsetFrames = floor((1.0 - uTimeOffset) * uFrameCount);
    float targetFrame = mod(currentFrame - offsetFrames, uFrameCount);
    
    // Remap uv.x to the specific frame slice
    float frameUVx = (targetFrame + uv.x) * frameWidth;
    
    vec2 texCoord = vec2(frameUVx, uv.y);
    
    // Scanline effect
    float scanline = sin(uv.y * 200.0 + uTime * 10.0) * 0.1;
    
    // Static noise
    float noise = fract(sin(dot(uv * uTime, vec2(12.9898, 78.233))) * 43758.5453);
    
    vec4 color = texture2D(uTexture, texCoord);
    
    // Desaturate and tint
    float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
    vec3 finalColor = mix(vec3(gray), color.rgb, 0.4); // Mostly desaturated
    finalColor *= uTint;
    
    // Add horror artifacts
    finalColor += vec3(scanline);
    finalColor += vec3(noise * 0.15);
    
    // Vignette
    float d = distance(uv, vec2(0.5));
    finalColor *= (1.0 - d * 1.5);

    gl_FragColor = vec4(finalColor, uOpacity);
  }
`;

interface ScreenMeshProps {
  position: THREE.Vector3;
  rotation: THREE.Euler;
  feed: StreamFeed | null;
  config: {
    distortion: number;
    timeOffset: number;
    colorGrade: string;
  };
}

// Create a safe default texture (1x1 black) to prevent shader crashes if feed is null
const DEFAULT_TEXTURE = new THREE.Texture();
const defaultCanvas = document.createElement('canvas');
defaultCanvas.width = 1;
defaultCanvas.height = 1;
const defaultCtx = defaultCanvas.getContext('2d');
if (defaultCtx) {
    defaultCtx.fillStyle = '#000000';
    defaultCtx.fillRect(0,0,1,1);
}
DEFAULT_TEXTURE.image = defaultCanvas;
DEFAULT_TEXTURE.needsUpdate = true;

export const ScreenMesh: React.FC<ScreenMeshProps> = ({ position, rotation, feed, config }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  
  const uniforms = useMemo(() => ({
    uTexture: { value: DEFAULT_TEXTURE },
    uTime: { value: 0 },
    uDistortion: { value: 0 },
    uSpeed: { value: 1 },
    uOpacity: { value: 0.9 },
    uTint: { value: new THREE.Color(config.colorGrade) },
    uFrameCount: { value: 60 },
    uPointer: { value: 0 },
    uTimeOffset: { value: 1 }
  }), []);

  useFrame((state) => {
    if (meshRef.current) {
      const mat = meshRef.current.material as THREE.ShaderMaterial;
      mat.uniforms.uTime.value = state.clock.elapsedTime;
      mat.uniforms.uDistortion.value = config.distortion;
      mat.uniforms.uTint.value.set(config.colorGrade);
      
      // Safe texture assignment
      if (feed?.texture) {
          mat.uniforms.uTexture.value = feed.texture;
          mat.uniforms.uFrameCount.value = feed.maxFrames;
          mat.uniforms.uPointer.value = feed.pointer / feed.maxFrames;
      } else {
          // Revert to default if feed is lost/null
          mat.uniforms.uTexture.value = DEFAULT_TEXTURE;
      }
      
      mat.uniforms.uTimeOffset.value = config.timeOffset;
    }
  });

  return (
    <mesh ref={meshRef} position={position} rotation={rotation}>
      <planeGeometry args={[16, 12, 10, 10]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};