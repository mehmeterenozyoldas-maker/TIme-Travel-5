import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { createXRStore } from '@react-three/xr';
import { EffectComposer, Noise, Vignette, Bloom, Glitch, Scanline } from '@react-three/postprocessing';
import { BlendFunction, GlitchMode } from 'postprocessing';
import { Experience } from './components/Experience';
import { HUD } from './components/HUD';
import { AppConfig, LayoutType, StreamFeed } from './types';
import { createCameraFeed, createSyntheticFeed, updateFeedBuffers } from './services/streamService';
import { OrbitControls } from '@react-three/drei';

const store = createXRStore();

const App: React.FC = () => {
  const [started, setStarted] = useState(false);
  const [feeds, setFeeds] = useState<StreamFeed[]>([]);
  const [config, setConfig] = useState<AppConfig>({
    layout: LayoutType.CYLINDER,
    distortion: 0.0,
    staticNoise: 0.2,
    timeOffset: 1.0, // 1.0 = Realtime
    jumpProbability: 0.05,
    rgbShift: 0.01,
    colorGrade: '#ffcccc'
  });

  const requestRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);

  // Initialize Camera / Streams
  const initStreams = async () => {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoDevices = devices.filter(d => d.kind === 'videoinput');
    
    const newFeeds: StreamFeed[] = [];

    if (videoDevices.length === 0) {
      // Create synthetic horror feeds
      newFeeds.push(createSyntheticFeed('syn_1', 0));
      newFeeds.push(createSyntheticFeed('syn_2', 1));
      newFeeds.push(createSyntheticFeed('syn_3', 2));
    } else {
      // Create camera feeds
      for (let i = 0; i < videoDevices.length; i++) {
        const feed = await createCameraFeed(`cam_${i}`, videoDevices[i].deviceId, videoDevices[i].label || `CAM_${i}`);
        newFeeds.push(feed);
      }
      // Add one synthetic noise channel for atmosphere
      newFeeds.push(createSyntheticFeed('syn_noise', 99));
    }

    setFeeds(newFeeds);
    setStarted(true);
  };

  // Animation Loop for Canvas buffers
  const animateBuffers = useCallback((time: number) => {
    const delta = (time - lastTimeRef.current) / 1000;
    lastTimeRef.current = time;
    
    // Update the canvas buffers (filmstrip logic)
    updateFeedBuffers(feeds, delta, time);

    requestRef.current = requestAnimationFrame(animateBuffers);
  }, [feeds]);

  useEffect(() => {
    if (started) {
        requestRef.current = requestAnimationFrame(animateBuffers);
    }
    return () => {
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
  }, [started, animateBuffers]);

  const toggleFeed = (id: string) => {
    setFeeds(prev => prev.map(f => f.id === id ? { ...f, enabled: !f.enabled } : f));
  };

  if (!started) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-black text-red-600 p-8 text-center">
        <div className="max-w-md border border-red-900 p-10 shadow-[0_0_50px_rgba(100,0,0,0.2)]">
          <h1 className="text-4xl font-bold mb-2 tracking-tighter">ECHO_CHAMBER</h1>
          <p className="text-sm text-gray-500 mb-8 font-mono">WARNING: VR PSYCHOSIS RISK DETECTED</p>
          <p className="text-gray-400 mb-8 text-xs leading-loose text-left font-mono">
            This application accesses available video inputs to generate a volumetric memory palace. 
            Visual artifacts, strobing lights, and unsettling imagery are integral to the experience.
          </p>
          <button 
            onClick={initStreams}
            className="w-full py-4 bg-red-900/20 hover:bg-red-900/50 border border-red-600 text-red-500 font-bold uppercase tracking-[0.3em] transition-all hover:scale-105"
          >
            Initiate Protocol
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <HUD 
        config={config} 
        feeds={feeds} 
        setConfig={setConfig} 
        onEnterVR={() => store.enterVR()} 
        onToggleFeed={toggleFeed}
      />
      
      <Canvas>
        <OrbitControls makeDefault />
        <Experience feeds={feeds} config={config} store={store} />
        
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
      </Canvas>
    </>
  );
};

export default App;
