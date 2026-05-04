import React, { useRef, useMemo, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { XR } from '@react-three/xr';
import * as THREE from 'three';
import { EffectComposer, Noise, Vignette, Bloom, Glitch, Scanline } from '@react-three/postprocessing';
import { BlendFunction, GlitchMode } from 'postprocessing';
import { ScreenMesh } from './ScreenMesh';
import { AppConfig, LayoutType, StreamFeed } from '../types';

const PARTICLE_COUNT = 800;

interface ExperienceProps {
  feeds: StreamFeed[];
  config: AppConfig;
  store: any; // XR Store
}

const getLayoutPosition = (index: number, total: number, type: LayoutType): { pos: THREE.Vector3, rot: THREE.Euler } => {
  const pos = new THREE.Vector3();
  const lookAt = new THREE.Vector3(0, 0, 0);

  switch (type) {
    case LayoutType.CYLINDER: {
      const radius = 35;
      const angle = (index / total) * Math.PI * 2;
      const y = (index % 3) * 15 - 15;
      pos.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      break;
    }
    case LayoutType.TUNNEL: {
      // Long corridor
      const zStep = 20;
      const z = -20 - (index * zStep);
      const angle = (index % 4) * (Math.PI / 2); // 4 walls
      const radius = 20;
      pos.set(Math.cos(angle) * radius, Math.sin(angle) * radius, z);
      // Look back at 0,0,z+10
      lookAt.set(0, 0, z + 50); 
      break;
    }
    case LayoutType.SPIRAL: {
      const t = index * 0.5;
      const radius = 10 + t;
      pos.set(Math.cos(t) * radius, t * 2 - 20, Math.sin(t) * radius);
      break;
    }
    case LayoutType.CHAOS: {
      // Random scattered
      const r = 50;
      pos.set(
        (Math.random() - 0.5) * r,
        (Math.random() - 0.5) * r,
        (Math.random() - 0.5) * r
      );
      break;
    }
    default: // SPHERE
      const phi = Math.acos(-1 + (2 * index) / total);
      const theta = Math.sqrt(total * Math.PI) * phi;
      const r = 40;
      pos.set(
        r * Math.cos(theta) * Math.sin(phi),
        r * Math.sin(theta) * Math.sin(phi),
        r * Math.cos(phi)
      );
      break;
  }

  const dummy = new THREE.Object3D();
  dummy.position.copy(pos);
  dummy.lookAt(lookAt); // Invert lookAt to face center usually
  if (type === LayoutType.TUNNEL) {
     dummy.lookAt(new THREE.Vector3(0,0, pos.z + 10)); // Face inward tunnel
     dummy.rotation.z = (index % 4) * (Math.PI / 2); // Correct orientation
  } else {
    dummy.lookAt(0, 0, 0);
  }
  
  return { pos, rot: dummy.rotation };
};

const HorrorParticles = () => {
    const pointsRef = useRef<THREE.Points>(null);
    const geometryRef = useRef<THREE.BufferGeometry>(null);
    
    const particles = useMemo(() => {
        const temp = new Float32Array(PARTICLE_COUNT * 3);
        for(let i=0; i<PARTICLE_COUNT; i++) {
            temp[i*3] = (Math.random() - 0.5) * 100;
            temp[i*3+1] = (Math.random() - 0.5) * 60;
            temp[i*3+2] = (Math.random() - 0.5) * 100;
        }
        return temp;
    }, []);

    useFrame((state) => {
        if(!pointsRef.current || !geometryRef.current) return;
        
        pointsRef.current.rotation.y = state.clock.elapsedTime * 0.05;
        
        // Safety check for attribute existence
        const posAttribute = geometryRef.current.getAttribute('position');
        if (posAttribute) {
            const positions = posAttribute.array as Float32Array;
            for(let i=0; i<PARTICLE_COUNT; i++) {
                // Gentle floating - modify array directly, do not re-assign attribute
                positions[i*3+1] += Math.sin(state.clock.elapsedTime + i) * 0.02;
            }
            posAttribute.needsUpdate = true;
        }
    });

    return (
        <points ref={pointsRef}>
            <bufferGeometry ref={geometryRef}>
                <bufferAttribute
                    attach="attributes-position"
                    count={particles.length / 3}
                    array={particles}
                    itemSize={3}
                />
            </bufferGeometry>
            <pointsMaterial
                size={0.2}
                color="#880000"
                transparent
                opacity={0.6}
                blending={THREE.AdditiveBlending}
                sizeAttenuation={true}
            />
        </points>
    );
};

export const Experience: React.FC<ExperienceProps> = ({ feeds, config, store }) => {
  const SCREEN_COUNT = 24;
  
  // Create screens
  const screens = useMemo(() => {
    return Array.from({ length: SCREEN_COUNT }).map((_, i) => ({
      id: i,
    }));
  }, []);

  return (
    <XR store={store}>
      <fogExp2 attach="fog" color="#050000" density={0.02} />
      <color attach="background" args={['#020000']} />
      
      <ambientLight intensity={0.2} color="#110000" />
      <pointLight position={[10, 10, 10]} intensity={0.5} color="#aa0000" />
      <pointLight position={[-10, -20, -10]} intensity={0.2} color="#0000aa" />

      {/* The Screens */}
      <group>
        {screens.map((screen, i) => {
            // Distribute feeds across screens cyclically
            const feed = feeds.length > 0 ? feeds[i % feeds.length] : null;
            const transform = getLayoutPosition(i, SCREEN_COUNT, config.layout);
            
            // Jitter position slightly based on config
            const jitterPos = transform.pos.clone();
            if (config.distortion > 0.1) {
                jitterPos.x += (Math.random() - 0.5) * config.distortion;
            }
            
            // Clone rotation to ensure no reference lock issues
            const jitterRot = transform.rot.clone();

            return (
                <ScreenMesh
                    key={i}
                    position={jitterPos}
                    rotation={jitterRot}
                    feed={feed}
                    config={config}
                />
            );
        })}
      </group>

      <HorrorParticles />

      <EffectComposer disableNormalPass>
        <Bloom luminanceThreshold={0.2} luminanceSmoothing={0.9} intensity={1.5} />
        <Noise opacity={config.staticNoise} blendFunction={BlendFunction.OVERLAY} />
        <Vignette eskil={false} offset={0.1} darkness={1.1} />
        <Glitch 
            delay={[1.5, 3.5]} 
            duration={[0.1, 0.3]} 
            strength={[0.1 + config.distortion, 0.2 + config.distortion]} 
            mode={GlitchMode.SPORADIC} 
            active={config.distortion > 0} 
            ratio={0.85}
        />
        <Scanline density={1.5} opacity={0.3} />
      </EffectComposer>
    </XR>
  );
};