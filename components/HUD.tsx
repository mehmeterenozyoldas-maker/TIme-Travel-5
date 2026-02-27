import React from 'react';
import { AppConfig, LayoutType, StreamFeed } from '../types';
import { Activity, Eye, Radio, SkipBack, Zap } from 'lucide-react';

interface HUDProps {
  config: AppConfig;
  feeds: StreamFeed[];
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
  onEnterVR: () => void;
  onToggleFeed: (id: string) => void;
}

export const HUD: React.FC<HUDProps> = ({ config, feeds, setConfig, onEnterVR, onToggleFeed }) => {
  
  const handleRangeChange = (key: keyof AppConfig) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setConfig(prev => ({ ...prev, [key]: parseFloat(e.target.value) }));
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-50 flex flex-col justify-between p-6">
      
      {/* Header */}
      <div className="flex justify-between items-start">
        <div className="pointer-events-auto bg-black/80 border border-red-900/30 p-4 rounded-sm backdrop-blur-sm max-w-sm">
          <h1 className="text-2xl font-bold text-red-600 tracking-widest glitch-text" data-text="ECHO_CHAMBER">ECHO_CHAMBER</h1>
          <div className="text-xs text-red-400 mt-1 mb-3">PROTOCOL_V3.0 // SURVEILLANCE_ACTIVE</div>
          
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-gray-400">
                <span className="flex items-center gap-2"><SkipBack size={12}/> TEMPORAL_OFFSET</span>
                <span className="font-mono text-red-500">{(config.timeOffset * 100).toFixed(0)}%</span>
              </div>
              <input 
                type="range" 
                min="0" max="1" step="0.01"
                value={config.timeOffset}
                onChange={handleRangeChange('timeOffset')}
                className="w-full accent-red-600 h-1 bg-gray-800 appearance-none cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-gray-400">
                <span className="flex items-center gap-2"><Zap size={12}/> SIGNAL_DECAY</span>
                <span className="font-mono text-red-500">{(config.distortion * 100).toFixed(0)}%</span>
              </div>
              <input 
                type="range" 
                min="0" max="0.5" step="0.01"
                value={config.distortion}
                onChange={handleRangeChange('distortion')}
                className="w-full accent-red-600 h-1 bg-gray-800 appearance-none cursor-pointer"
              />
            </div>
          </div>
        </div>

        <button 
          onClick={onEnterVR}
          className="pointer-events-auto bg-red-900/20 hover:bg-red-900/40 border border-red-500/50 text-red-500 px-6 py-2 uppercase tracking-widest text-sm font-bold transition-all hover:shadow-[0_0_15px_rgba(220,38,38,0.5)]"
        >
          ENTER_SIMULATION [VR]
        </button>
      </div>

      {/* Footer / Feeds */}
      <div className="flex gap-4 items-end pointer-events-auto">
        <div className="bg-black/80 border border-red-900/30 p-4 rounded-sm backdrop-blur-sm w-64">
           <div className="text-xs text-gray-500 mb-2 uppercase tracking-wider flex items-center gap-2">
             <Activity size={12} /> Live Feeds ({feeds.filter(f => f.enabled).length})
           </div>
           <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
             {feeds.map(feed => (
               <div key={feed.id} className="flex items-center justify-between bg-black/40 p-2 border-l-2 border-red-900 hover:bg-red-900/10 transition-colors">
                 <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-gray-300">{feed.label}</span>
                    <span className="text-[9px] font-mono text-red-800">{feed.metrics.fps} FPS // {feed.metrics.latency.toFixed(0)}ms</span>
                 </div>
                 <button 
                  onClick={() => onToggleFeed(feed.id)}
                  className={`p-1 rounded-full ${feed.enabled ? 'text-red-500' : 'text-gray-700'}`}>
                   <Eye size={14} />
                 </button>
               </div>
             ))}
             {feeds.length === 0 && <div className="text-[10px] text-gray-600 italic">No signals detected...</div>}
           </div>
        </div>

        <div className="bg-black/80 border border-red-900/30 p-4 rounded-sm backdrop-blur-sm flex-1">
          <div className="text-xs text-gray-500 mb-2 uppercase tracking-wider flex items-center gap-2">
             <Radio size={12} /> Topology
          </div>
          <div className="flex gap-2 flex-wrap">
            {Object.values(LayoutType).map(type => (
              <button
                key={type}
                onClick={() => setConfig(prev => ({...prev, layout: type}))}
                className={`text-[10px] px-3 py-1 border ${config.layout === type ? 'border-red-500 bg-red-900/30 text-white' : 'border-gray-800 text-gray-500 hover:border-gray-600'}`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
