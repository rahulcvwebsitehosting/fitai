import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Activity, Settings, History, Play, StopCircle, Volume2, VolumeX, ShieldCheck, ChevronRight, User, Target, Flame, LayoutGrid, Zap, Brain, ChevronLeft, Loader2, Dumbbell, UserCheck, Plus, Search, Check, Edit3, AlertTriangle, Clock, Calendar } from 'lucide-react';
import { WorkoutType, FormQuality, RepData, WorkoutSession, UserStats } from './types';
import { calculateAngle } from './utils/math';
import { voiceService } from './services/voice';
import { WorkoutOverlay } from './components/WorkoutOverlay';
import { Dashboard } from './components/Dashboard';
import { GoogleGenAI, Type } from "@google/genai";

const INITIAL_STATS: UserStats = {
  dailyGoal: 50,
  totalRepsToday: 0,
  streak: 5,
  lastWorkoutDate: new Date().toISOString(),
  history: []
};

const WORKOUT_CATALOG = [
  { type: WorkoutType.PUSH_UP, icon: <Dumbbell />, color: "emerald", desc: "Chest & Triceps Focus" },
  { type: WorkoutType.SQUAT, icon: <Activity />, color: "blue", desc: "Lower Body Strength" },
  { type: WorkoutType.LUNGE, icon: <Zap />, color: "orange", desc: "Balance & Leg Power" },
  { type: WorkoutType.PLANK, icon: <ShieldCheck />, color: "purple", desc: "Core Stability" },
  { type: WorkoutType.BICEP_CURL, icon: <Flame />, color: "red", desc: "Isolated Arm Growth" },
  { type: WorkoutType.JUMPING_JACK, icon: <Zap />, color: "yellow", desc: "Cardio & Full Body" },
  { type: WorkoutType.OVERHEAD_PRESS, icon: <Target />, color: "indigo", desc: "Shoulder Hypertrophy" },
  { type: WorkoutType.GLUTE_BRIDGE, icon: <Activity />, color: "pink", desc: "Posterior Chain" },
];

const App: React.FC = () => {
  const [view, setView] = useState<'HOME' | 'SELECT' | 'CONFIRM_CUSTOM' | 'WORKOUT' | 'SUMMARY'>('HOME');
  const [stats, setStats] = useState<UserStats>(INITIAL_STATS);
  const [currentSession, setCurrentSession] = useState<WorkoutSession | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedWorkout, setSelectedWorkout] = useState<WorkoutType | string | null>(null);
  const [activeLogic, setActiveLogic] = useState<WorkoutType>(WorkoutType.CUSTOM);
  const [aiCoachMessage, setAiCoachMessage] = useState<string>("Ready to break some limits?");
  const [customWorkoutName, setCustomWorkoutName] = useState("");
  const [customInterpretation, setCustomInterpretation] = useState<string>("");
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const poseRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);

  const [repCount, setRepCount] = useState(0);
  const [currentQuality, setCurrentQuality] = useState(0);
  const [feedback, setFeedback] = useState<string[]>([]);
  const [lastRepQuality, setLastRepQuality] = useState<FormQuality | null>(null);
  
  const stateRef = useRef<'UP' | 'DOWN'>('UP');
  const downTimestampRef = useRef<number>(0);
  const repsRef = useRef<RepData[]>([]);
  const errorCountRef = useRef<Record<string, number>>({});
  const lastRepTimestamp = useRef<number>(0);

  // Rep Counting Logic Refinement
  const angleBufferRef = useRef<Record<string, number[]>>({});
  const getSmoothedAngle = useCallback((key: string, newAngle: number) => {
    if (!angleBufferRef.current[key]) angleBufferRef.current[key] = [];
    angleBufferRef.current[key].push(newAngle);
    if (angleBufferRef.current[key].length > 5) angleBufferRef.current[key].shift();
    return angleBufferRef.current[key].reduce((a, b) => a + b, 0) / angleBufferRef.current[key].length;
  }, []);

  const toggleVoice = () => {
    setVoiceEnabled(prev => {
      const nextVal = !prev;
      voiceService.setEnabled(nextVal);
      return nextVal;
    });
  };

  const interpretCustomWorkout = async () => {
    if (!customWorkoutName.trim()) return;
    setIsInterpreting(true);
    setView('CONFIRM_CUSTOM');
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `The user wants to perform a custom workout named "${customWorkoutName}". 
        Interpret this movement. Decide if it maps to known biomechanics (Push-up, Squat, Bicep Curl, Overhead Press, or Lunge).
        Return a JSON object with: 
        1. 'explanation': (Engaging 2-sentence description of joint focus).
        2. 'bestMatch': (The most similar WorkoutType, or 'Custom Movement').`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              explanation: { type: Type.STRING },
              bestMatch: { type: Type.STRING }
            },
            required: ["explanation", "bestMatch"]
          },
          systemInstruction: "You are a professional biomechanics coach. Be precise and encouraging."
        }
      });
      
      const data = JSON.parse(response.text || "{}");
      setCustomInterpretation(data.explanation || `I'll track the rhythm of your movement for ${customWorkoutName}.`);
      setActiveLogic(data.bestMatch as WorkoutType || WorkoutType.CUSTOM);
    } catch (err) {
      console.error("Interpretation error:", err);
      setCustomInterpretation(`Ready to track ${customWorkoutName}. Let's get to it.`);
      setActiveLogic(WorkoutType.CUSTOM);
    } finally {
      setIsInterpreting(false);
    }
  };

  const processWorkout = useCallback((landmarks: any[]) => {
    if (!landmarks || landmarks.length < 33 || !selectedWorkout) return;

    const lShoulder = landmarks[11], rShoulder = landmarks[12];
    const lHip = landmarks[23], rHip = landmarks[24];
    const lKnee = landmarks[25], rKnee = landmarks[26];
    const lAnkle = landmarks[27], rAnkle = landmarks[28];
    const lElbow = landmarks[13], rElbow = landmarks[14];
    const lWrist = landmarks[15], rWrist = landmarks[16];

    let angle = 180;
    let threshold_down = 95;
    let threshold_up = 155;
    let localFeedback: string[] = [];
    const now = Date.now();

    // Mapping active logic to specific joint thresholds
    switch (activeLogic) {
      case WorkoutType.PUSH_UP:
        angle = getSmoothedAngle('elbow', (calculateAngle(lShoulder, lElbow, lWrist) + calculateAngle(rShoulder, rElbow, rWrist)) / 2);
        threshold_down = 95;
        threshold_up = 150;
        break;
      case WorkoutType.SQUAT:
        angle = getSmoothedAngle('knee', (calculateAngle(lHip, lKnee, lAnkle) + calculateAngle(rHip, rKnee, rAnkle)) / 2);
        threshold_down = 105;
        threshold_up = 160;
        break;
      case WorkoutType.BICEP_CURL:
        angle = getSmoothedAngle('elbow', (calculateAngle(lShoulder, lElbow, lWrist) + calculateAngle(rShoulder, rElbow, rWrist)) / 2);
        threshold_down = 60;
        threshold_up = 145;
        break;
      case WorkoutType.OVERHEAD_PRESS:
        angle = getSmoothedAngle('elbow', (calculateAngle(lShoulder, lElbow, lWrist) + calculateAngle(rShoulder, rElbow, rWrist)) / 2);
        threshold_down = 85;
        threshold_up = 165;
        break;
      default:
        // Universal Signal Detection Logic
        // We look for a cycle in either elbows or knees
        const elbow = (calculateAngle(lShoulder, lElbow, lWrist) + calculateAngle(rShoulder, rElbow, rWrist)) / 2;
        const knee = (calculateAngle(lHip, lKnee, lAnkle) + calculateAngle(rHip, rKnee, rAnkle)) / 2;
        angle = Math.min(elbow, knee);
        threshold_down = 100;
        threshold_up = 150;
    }

    // Debounced rep detection
    if (stateRef.current === 'UP' && angle < threshold_down) {
      stateRef.current = 'DOWN';
      downTimestampRef.current = now;
    } else if (stateRef.current === 'DOWN' && angle > threshold_up) {
      // Cooldown to prevent ghost reps
      if (now - lastRepTimestamp.current > 800) {
        stateRef.current = 'UP';
        lastRepTimestamp.current = now;
        const duration = (now - downTimestampRef.current) / 1000;
        
        const qScore = Math.min(100, Math.max(0, 100 - (Math.abs(duration - 2) * 15)));
        let label = FormQuality.GOOD;
        if (qScore > 90) label = FormQuality.PERFECT;
        else if (qScore < 60) label = FormQuality.POOR;

        const newRep: RepData = {
          repNumber: repsRef.current.length + 1,
          quality: qScore,
          qualityLabel: label,
          duration,
          timestamp: now,
          feedback: [...localFeedback]
        };

        repsRef.current.push(newRep);
        setRepCount(repsRef.current.length);
        setLastRepQuality(label);
        voiceService.speak(`${repsRef.current.length}`);
      }
    }

    setCurrentQuality(Math.round(100 - Math.abs(angle - threshold_down)));
    setFeedback(localFeedback);
  }, [activeLogic, selectedWorkout, getSmoothedAngle]);

  const onResults = useCallback((results: any) => {
    if (!results.poseLandmarks || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d')!;
    ctx.save();
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    
    // Draw skeletal mesh
    const connections = (window as any).POSE_CONNECTIONS;
    if (connections) {
      window.drawConnectors(ctx, results.poseLandmarks, connections, { color: '#ffffff20', lineWidth: 4 });
      window.drawConnectors(ctx, results.poseLandmarks, connections, { color: '#10b981', lineWidth: 1 });
      window.drawLandmarks(ctx, results.poseLandmarks, { color: '#ffffff', lineWidth: 1, radius: 2 });
    }
    
    processWorkout(results.poseLandmarks);
    ctx.restore();
  }, [processWorkout]);

  useEffect(() => {
    if (view === 'WORKOUT' && videoRef.current) {
      setLoading(true);
      const initMediaPipe = async () => {
        try {
          if (!window.Pose) throw new Error("Vision engine not loaded.");
          const pose = new window.Pose({ locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}` });
          pose.setOptions({ modelComplexity: 1, smoothLandmarks: true, minDetectionConfidence: 0.6, minTrackingConfidence: 0.6 });
          pose.onResults(onResults);
          poseRef.current = pose;
          
          const camera = new window.Camera(videoRef.current, {
            onFrame: async () => { if (poseRef.current && videoRef.current) await poseRef.current.send({ image: videoRef.current }); },
            width: 1280, height: 720,
          });
          await camera.start();
          cameraRef.current = camera;
          setLoading(false);
        } catch (err: any) {
          setInitError(err.message);
          setLoading(false);
        }
      };
      initMediaPipe();
    }
    return () => { if (cameraRef.current) cameraRef.current.stop(); if (poseRef.current) poseRef.current.close(); };
  }, [view, onResults]);

  const startWorkoutFlow = (type: WorkoutType | string) => {
    setSelectedWorkout(type);
    if (type !== WorkoutType.CUSTOM) setActiveLogic(type as WorkoutType);
    setRepCount(0); repsRef.current = [];
    stateRef.current = 'UP';
    setAiCoachMessage("Focus on your form. Accuracy over speed.");
    setCurrentSession({
      id: Math.random().toString(36).substr(2, 9),
      type,
      startTime: Date.now(),
      reps: [],
      totalReps: 0,
      averageQuality: 0
    });
    setView('WORKOUT');
  };

  const endWorkout = () => {
    if (!currentSession) return;
    const avg = repsRef.current.length > 0 ? repsRef.current.reduce((a, b) => a + b.quality, 0) / repsRef.current.length : 0;
    const session: WorkoutSession = { ...currentSession, endTime: Date.now(), reps: [...repsRef.current], totalReps: repsRef.current.length, averageQuality: avg };
    setStats(prev => ({
      ...prev,
      totalRepsToday: prev.totalRepsToday + session.totalReps,
      history: [session, ...prev.history].slice(0, 10)
    }));
    setCurrentSession(session);
    setView('SUMMARY');
  };

  return (
    <div className="min-h-screen bg-[#0A0B10] flex text-white font-sans overflow-hidden">
      {/* PERSISTENT ACCESSIBLE SIDEBAR */}
      <aside 
        className={`fixed md:relative z-50 h-screen transition-all duration-300 bg-[#0E0F16] border-r border-white/5 flex flex-col p-6 shadow-2xl ${sidebarOpen ? 'w-64' : 'w-20'}`}
        aria-label="Main Navigation"
      >
        <div className="flex items-center gap-4 mb-12">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/20">
            <Activity className="text-black" size={24} />
          </div>
          {sidebarOpen && <span className="text-xl font-black tracking-tighter uppercase italic">VITAL<span className="text-emerald-500">CORE</span></span>}
        </div>
        
        <nav className="flex-1 space-y-4">
          <button 
            onClick={() => setView('HOME')}
            className={`flex items-center gap-4 w-full p-3 rounded-xl transition-all ${view === 'HOME' ? 'bg-emerald-500/10 text-emerald-400' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
            title="Dashboard"
          >
            <LayoutGrid size={24} />
            {sidebarOpen && <span className="font-bold text-sm tracking-wide">Dashboard</span>}
          </button>
          <button 
            onClick={() => setView('SELECT')}
            className={`flex items-center gap-4 w-full p-3 rounded-xl transition-all ${view === 'SELECT' ? 'bg-emerald-500/10 text-emerald-400' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
            title="Workout Library"
          >
            <Dumbbell size={24} />
            {sidebarOpen && <span className="font-bold text-sm tracking-wide">Library</span>}
          </button>
          <button 
            className="flex items-center gap-4 w-full p-3 rounded-xl text-gray-500 hover:text-white hover:bg-white/5 transition-all"
            title="History"
          >
            <History size={24} />
            {sidebarOpen && <span className="font-bold text-sm tracking-wide">History</span>}
          </button>
        </nav>

        <div className="mt-auto space-y-4">
          <button 
            onClick={toggleVoice}
            className="flex items-center gap-4 w-full p-3 rounded-xl text-gray-500 hover:text-white hover:bg-white/5 transition-all"
            title={voiceEnabled ? "Mute Voice Coach" : "Unmute Voice Coach"}
          >
            {voiceEnabled ? <Volume2 size={24} /> : <VolumeX size={24} />}
            {sidebarOpen && <span className="font-bold text-sm tracking-wide">{voiceEnabled ? 'Voice ON' : 'Voice OFF'}</span>}
          </button>
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="flex items-center gap-4 w-full p-3 rounded-xl text-gray-500 hover:text-white bg-white/5 transition-all"
            aria-expanded={sidebarOpen}
          >
            {sidebarOpen ? <ChevronLeft size={24} /> : <ChevronRight size={24} />}
            {sidebarOpen && <span className="font-bold text-sm tracking-wide">Collapse</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 h-screen overflow-y-auto relative bg-[#0A0B10]">
        {/* VIEW: HOME / DASHBOARD */}
        {view === 'HOME' && (
          <div className="p-8 md:p-16 max-w-7xl mx-auto space-y-12 animate-in fade-in duration-700">
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <h1 className="text-5xl font-black uppercase tracking-tighter leading-none mb-2">Performance <span className="text-emerald-500">Hub</span></h1>
                <p className="text-gray-500 font-bold uppercase tracking-widest text-[10px]">Welcome back, Athlete. You're on a {stats.streak} day streak.</p>
              </div>
              <button 
                onClick={() => setView('SELECT')}
                className="group bg-emerald-500 text-black px-8 py-5 rounded-[2rem] font-black uppercase text-sm tracking-widest hover:bg-emerald-400 transition-all flex items-center gap-3 shadow-xl shadow-emerald-500/20 active:scale-95"
              >
                <Play fill="currentColor" size={18} /> START NEW SESSION
              </button>
            </header>

            {/* QUICK STATS GRID */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="glass p-8 rounded-[2.5rem] border-white/5 relative overflow-hidden group">
                <div className="flex justify-between items-start mb-6">
                  <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-400">
                    <Target size={24} />
                  </div>
                  <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Daily Progress</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-black tracking-tighter">{stats.totalRepsToday}</span>
                  <span className="text-xl font-bold text-gray-600">/ {stats.dailyGoal} REPS</span>
                </div>
                <div className="w-full h-1.5 bg-white/5 rounded-full mt-6 overflow-hidden">
                  <div 
                    className="h-full bg-emerald-500 transition-all duration-1000" 
                    style={{ width: `${Math.min(100, (stats.totalRepsToday / stats.dailyGoal) * 100)}%` }} 
                  />
                </div>
              </div>

              <div className="glass p-8 rounded-[2.5rem] border-white/5 relative overflow-hidden">
                <div className="flex justify-between items-start mb-6">
                  <div className="w-12 h-12 bg-blue-500/10 rounded-2xl flex items-center justify-center text-blue-400">
                    <Zap size={24} />
                  </div>
                  <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Total Intensity</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-black tracking-tighter">{Math.round(stats.totalRepsToday * 0.4)}</span>
                  <span className="text-xl font-bold text-gray-600">CALORIES</span>
                </div>
                <p className="text-[10px] font-bold text-blue-400/60 mt-4 uppercase tracking-widest">Estimated based on volume</p>
              </div>

              <div className="glass p-8 rounded-[2.5rem] border-white/5 relative overflow-hidden group">
                <div className="flex justify-between items-start mb-6">
                  <div className="w-12 h-12 bg-orange-500/10 rounded-2xl flex items-center justify-center text-orange-400">
                    <Flame size={24} />
                  </div>
                  <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Activity Streak</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-black tracking-tighter">{stats.streak}</span>
                  <span className="text-xl font-bold text-gray-600">DAYS</span>
                </div>
                <div className="flex gap-1 mt-6">
                  {[1,2,3,4,5,6,7].map(d => (
                    <div key={d} className={`h-1 flex-1 rounded-full ${d <= stats.streak % 7 ? 'bg-orange-400' : 'bg-white/5'}`} />
                  ))}
                </div>
              </div>
            </section>

            {/* RECENT ACTIVITY & QUICK START */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-12">
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-xl font-black uppercase tracking-tight">Recent Sessions</h3>
                  <button className="text-[10px] font-black text-emerald-400 uppercase tracking-widest hover:underline">View History</button>
                </div>
                <div className="space-y-3">
                  {stats.history.length === 0 ? (
                    <div className="bg-white/5 border border-dashed border-white/10 p-12 rounded-[2rem] text-center">
                      <p className="text-gray-500 font-bold text-sm">No recent activity. Let's start training!</p>
                    </div>
                  ) : (
                    stats.history.map((s, idx) => (
                      <div key={idx} className="glass p-5 rounded-2xl border-white/5 flex items-center justify-between group hover:border-emerald-500/30 transition-all">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center text-emerald-400">
                            <Clock size={20} />
                          </div>
                          <div>
                            <p className="font-bold text-sm uppercase">{s.type}</p>
                            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">{new Date(s.startTime).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-xl">{s.totalReps} <span className="text-[10px] text-gray-500">REPS</span></p>
                          <p className={`text-[10px] font-black uppercase ${s.averageQuality > 80 ? 'text-emerald-400' : 'text-blue-400'}`}>
                            {Math.round(s.averageQuality)}% SCORE
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-xl font-black uppercase tracking-tight">Quick Start</h3>
                <div className="grid grid-cols-2 gap-4">
                  {WORKOUT_CATALOG.slice(0, 4).map(w => (
                    <button 
                      key={w.type}
                      onClick={() => startWorkoutFlow(w.type)}
                      className="glass p-6 rounded-[2rem] border-white/5 text-left hover:bg-white/5 hover:border-emerald-500/50 transition-all group active:scale-95"
                    >
                      <div className="text-emerald-400 mb-4 group-hover:scale-110 transition-transform">{w.icon}</div>
                      <p className="font-black text-sm uppercase mb-1">{w.type}</p>
                      <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Train Now</p>
                    </button>
                  ))}
                  <button 
                    onClick={() => setView('SELECT')}
                    className="glass p-6 rounded-[2rem] border-dashed border-white/20 text-left hover:border-emerald-500/50 transition-all flex flex-col justify-center items-center gap-2 group"
                  >
                    <Plus className="text-gray-500 group-hover:text-emerald-400 transition-colors" size={24} />
                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest group-hover:text-emerald-400 transition-colors">See Library</p>
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* VIEW: SELECT WORKOUT */}
        {view === 'SELECT' && (
          <div className="p-8 md:p-16 max-w-7xl mx-auto space-y-12 animate-in slide-in-from-bottom-5 duration-500">
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-8">
              <div>
                <h2 className="text-4xl font-black uppercase tracking-tight">Movement <span className="text-emerald-500">Library</span></h2>
                <p className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Select a pattern or type any custom movement below.</p>
              </div>
              <div className="relative group w-full md:w-96">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-emerald-500 transition-colors" size={20} />
                <input 
                  type="text" 
                  placeholder="SEARCH OR ADD CUSTOM..." 
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-6 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all text-xs font-bold tracking-widest uppercase"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && searchQuery && (setCustomWorkoutName(searchQuery), interpretCustomWorkout())}
                />
              </div>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pb-20">
              {WORKOUT_CATALOG.filter(w => w.type.toLowerCase().includes(searchQuery.toLowerCase())).map((item) => (
                <button 
                  key={item.type}
                  onClick={() => startWorkoutFlow(item.type)}
                  className="glass group p-8 rounded-[2.5rem] text-left hover:bg-white/10 transition-all border border-white/5 hover:border-emerald-500/50 relative overflow-hidden active:scale-[0.98]"
                >
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-6 bg-white/5 text-emerald-400 group-hover:scale-110 transition-transform">
                    {item.icon}
                  </div>
                  <h3 className="text-2xl font-black uppercase tracking-tight mb-2">{item.type}</h3>
                  <p className="text-gray-500 text-[10px] font-bold uppercase tracking-widest">{item.desc}</p>
                  <div className="mt-8 flex items-center gap-2 text-[10px] font-black tracking-[0.2em] text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    TRAIN SESSION <ChevronRight size={14} />
                  </div>
                </button>
              ))}

              {/* CUSTOM CARD */}
              <div className="glass p-8 rounded-[2.5rem] border border-dashed border-white/20 flex flex-col justify-center space-y-6">
                 <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center text-white/40">
                    <Plus size={24} />
                 </div>
                 <div className="space-y-1">
                   <h3 className="text-xl font-black uppercase tracking-tight">Custom Mode</h3>
                   <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Type a name to use AI tracking.</p>
                 </div>
                 <div className="flex flex-col gap-2">
                   <input 
                     type="text" 
                     placeholder="e.g. Kettlebell Swings" 
                     className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-[10px] font-bold uppercase tracking-widest outline-none focus:border-emerald-500 transition-colors"
                     value={customWorkoutName}
                     onChange={(e) => setCustomWorkoutName(e.target.value)}
                   />
                   <button 
                     disabled={!customWorkoutName.trim()}
                     onClick={interpretCustomWorkout}
                     className="bg-white text-black py-3 rounded-xl font-black text-[10px] uppercase tracking-[0.2em] disabled:opacity-30 transition-all hover:bg-gray-200"
                   >
                     ANALYZE MOVEMENT
                   </button>
                 </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: WORKOUT SCREEN */}
        {view === 'WORKOUT' && (
          <div className="h-screen relative bg-black animate-in fade-in duration-1000">
            {loading && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 backdrop-blur-xl">
                 <div className="relative mb-6">
                    <Loader2 className="text-emerald-500 animate-spin" size={64} />
                    <Brain size={24} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white" />
                 </div>
                 <h2 className="text-2xl font-black uppercase tracking-tighter text-white">Initializing Vision AI</h2>
                 <p className="text-gray-500 font-bold uppercase tracking-widest text-[10px] mt-2 animate-pulse">Syncing biomechanical nodes...</p>
              </div>
            )}
            {initError && (
               <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black p-8 text-center">
                  <AlertTriangle className="text-red-500 mb-6" size={64} />
                  <h2 className="text-2xl font-black uppercase tracking-tighter text-white">Vision Failure</h2>
                  <p className="text-gray-400 font-medium mt-2 max-w-md">{initError}</p>
                  <button onClick={() => setView('SELECT')} className="mt-8 bg-white text-black px-10 py-4 rounded-full font-black uppercase text-sm">Return to Library</button>
               </div>
            )}
            <video ref={videoRef} className="w-full h-full object-cover transform -scale-x-100 opacity-60" playsInline muted />
            <canvas ref={canvasRef} width={1280} height={720} className="absolute inset-0 w-full h-full object-cover transform -scale-x-100" />
            
            <WorkoutOverlay 
              repCount={repCount}
              quality={currentQuality}
              feedback={feedback}
              lastRepQuality={lastRepQuality}
              workoutType={selectedWorkout === WorkoutType.CUSTOM ? customWorkoutName : (selectedWorkout as string)}
              aiCoachMessage={aiCoachMessage}
            />

            <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-6 glass px-8 py-5 rounded-full border-white/20 shadow-2xl pointer-events-auto">
              <button 
                onClick={toggleVoice}
                className={`p-4 rounded-full transition-all ${voiceEnabled ? 'bg-emerald-500 text-black' : 'bg-white/5 text-gray-500'}`}
              >
                {voiceEnabled ? <Volume2 size={24} /> : <VolumeX size={24} />}
              </button>
              <button 
                onClick={endWorkout}
                className="bg-red-500 text-white px-10 py-4 rounded-full font-black uppercase text-sm tracking-widest hover:bg-red-600 transition-all active:scale-95 flex items-center gap-3"
              >
                <StopCircle size={20} /> STOP SESSION
              </button>
              <button className="p-4 rounded-full bg-white/5 text-gray-400 hover:text-white transition-colors">
                <Settings size={24} />
              </button>
            </div>
          </div>
        )}

        {/* VIEW: CONFIRM CUSTOM AI ANALYSIS */}
        {view === 'CONFIRM_CUSTOM' && (
          <div className="p-8 md:p-16 max-w-4xl mx-auto h-full flex items-center justify-center animate-in zoom-in-95 duration-500">
             <div className="glass p-12 rounded-[3rem] border border-white/10 w-full relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-5">
                   <Brain size={200} />
                </div>
                <div className="relative z-10 space-y-8">
                  <div className="flex items-center gap-4 text-emerald-400">
                    <Brain size={32} />
                    <span className="text-[10px] font-black uppercase tracking-[0.3em]">AI Biomechanical Analysis</span>
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-4xl font-black uppercase tracking-tight">Calibrating {customWorkoutName}</h2>
                    <p className="text-gray-500 font-bold uppercase tracking-widest text-[10px]">Interpreting movement patterns...</p>
                  </div>
                  <div className="bg-white/5 border border-white/5 p-10 rounded-[2rem] min-h-[160px] flex items-center justify-center">
                    {isInterpreting ? (
                      <div className="flex flex-col items-center gap-4 text-emerald-400/60">
                        <Loader2 className="animate-spin" size={32} />
                        <span className="text-[10px] font-black uppercase tracking-widest">Synthesizing tracking logic...</span>
                      </div>
                    ) : (
                      <div className="space-y-4 text-center">
                        <p className="text-xl font-bold text-white leading-relaxed italic">
                          "{customInterpretation}"
                        </p>
                        <div className="inline-block px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-[10px] font-black text-emerald-400 uppercase tracking-[0.2em]">
                          Pattern Detected: {activeLogic}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-4 pt-4">
                    <button 
                      onClick={() => startWorkoutFlow(WorkoutType.CUSTOM)}
                      disabled={isInterpreting}
                      className="flex-1 bg-emerald-500 text-black py-6 rounded-2xl font-black uppercase tracking-widest hover:bg-emerald-400 transition-all active:scale-95 flex items-center justify-center gap-3 disabled:opacity-30"
                    >
                      <Check size={20} /> YES, START TRAINING
                    </button>
                    <button 
                      onClick={() => setView('SELECT')}
                      disabled={isInterpreting}
                      className="flex-1 bg-white/5 border border-white/10 text-white py-6 rounded-2xl font-black uppercase tracking-widest hover:bg-white/10 transition-all active:scale-95 flex items-center justify-center gap-3 disabled:opacity-30"
                    >
                      <Edit3 size={20} /> EDIT NAME
                    </button>
                  </div>
                </div>
             </div>
          </div>
        )}

        {/* VIEW: SUMMARY DASHBOARD */}
        {view === 'SUMMARY' && currentSession && (
          <Dashboard session={currentSession} onClose={() => setView('HOME')} />
        )}
      </main>
    </div>
  );
};

export default App;