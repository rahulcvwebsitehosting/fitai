
import React from 'react';
import { FormQuality } from '../types';
import { AlertCircle, CheckCircle, Brain, Target, Loader2 } from 'lucide-react';

interface WorkoutOverlayProps {
  repCount: number;
  quality: number;
  feedback: string[];
  lastRepQuality: FormQuality | null;
  workoutType: string;
  aiCoachMessage: string;
}

export const WorkoutOverlay: React.FC<WorkoutOverlayProps> = ({ 
  repCount, 
  quality, 
  feedback, 
  lastRepQuality,
  workoutType,
  aiCoachMessage
}) => {
  const isBackStraight = !feedback.includes('STRAIGHTEN BACK') && !feedback.includes('HIPS TOO HIGH') && !feedback.includes('HIPS TOO LOW');

  return (
    <div className="absolute inset-0 pointer-events-none select-none p-6 flex flex-col justify-between">
      {/* Top Floating Status */}
      <div className="flex justify-between items-start">
        <div className="flex flex-col gap-4">
          <div className="glass px-4 py-2 rounded-xl flex items-center gap-3 w-fit">
            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse shadow-[0_0_8px_#34d399]" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
              {workoutType} MODE
            </span>
          </div>

          {/* AI Coach Bubble */}
          <div className="flex items-start gap-3 animate-in slide-in-from-left-5 duration-500">
             <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center shadow-[0_0_15px_#3b82f680] shrink-0">
               <Brain size={20} className="text-white" />
             </div>
             <div className="glass px-5 py-3 rounded-2xl rounded-tl-none max-w-xs border-l-2 border-l-blue-400">
               <p className="text-xs font-bold text-white leading-relaxed italic">{aiCoachMessage}</p>
             </div>
          </div>
        </div>
        
        <div className="flex flex-col items-end gap-3">
          <div className="glass px-6 py-4 rounded-2xl flex flex-col items-center min-w-[100px] neon-border">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1">REPS</span>
            <span className="text-5xl font-bold tracking-tighter text-white">{repCount}</span>
          </div>
        </div>
      </div>

      {/* Main Feedback Label (Center) */}
      <div className="flex flex-col items-center justify-center">
        {feedback.length > 0 ? (
          <div className="bg-red-500/10 backdrop-blur-xl px-8 py-4 rounded-full border border-red-500/20 animate-in zoom-in duration-300">
            <span className="text-red-400 text-xl font-bold uppercase tracking-[0.15em] flex items-center gap-2">
              <AlertCircle size={20} />
              {feedback[0]}
            </span>
          </div>
        ) : (
          repCount > 0 && (
              <div className="bg-emerald-500/10 backdrop-blur-xl px-8 py-4 rounded-full border border-emerald-500/20 animate-in zoom-in duration-300">
              <span className="text-emerald-400 text-xl font-bold uppercase tracking-[0.15em] flex items-center gap-2">
                <CheckCircle size={20} />
                FORM OPTIMAL
              </span>
            </div>
          )
        )}
      </div>

      {/* Side Feedback Panel (Right) */}
      <div className="absolute right-6 top-1/2 -translate-y-1/2 w-48 space-y-3 hidden md:block">
        <div className="glass p-4 rounded-2xl border-l-4 border-emerald-400">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-gray-400 uppercase">CORE</span>
            {isBackStraight ? <CheckCircle size={14} className="text-emerald-400" /> : <AlertCircle size={14} className="text-red-400" />}
          </div>
          <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
            <div className={`h-full transition-all duration-500 ${isBackStraight ? 'bg-emerald-400' : 'bg-red-400'}`} style={{ width: isBackStraight ? '100%' : '30%' }} />
          </div>
        </div>
        <div className="glass p-4 rounded-2xl border-l-4 border-blue-400">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-gray-400 uppercase">RANGE</span>
            <CheckCircle size={14} className="text-blue-400" />
          </div>
          <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-blue-400 transition-all duration-500" style={{ width: '85%' }} />
          </div>
        </div>
      </div>

      {/* Bottom Stats Pouch */}
      <div className="flex justify-between items-end gap-6">
        <div className="flex-1 max-w-sm">
          <div className="glass p-5 rounded-3xl border border-white/5">
            <div className="flex justify-between items-center mb-3">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">LIVE FORM SCORE</span>
              <span className="text-xl font-bold text-emerald-400 neon-text">{quality}%</span>
            </div>
            <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
              <div 
                className="h-full transition-all duration-500 bg-gradient-to-r from-blue-600 via-emerald-400 to-emerald-500"
                style={{ width: `${quality}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          {lastRepQuality && (
            <div className={`px-5 py-3 rounded-2xl font-bold text-sm border flex items-center gap-2 animate-in slide-in-from-right-10
              ${lastRepQuality === FormQuality.PERFECT ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400 shadow-[0_0_15px_#10b98130]' : 
                lastRepQuality === FormQuality.GOOD ? 'bg-blue-500/20 border-blue-500/50 text-blue-400' : 
                'bg-amber-500/20 border-amber-500/50 text-amber-400'}`}>
              <Target size={16} />
              {lastRepQuality.toUpperCase()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
