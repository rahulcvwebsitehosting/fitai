
import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { WorkoutSession, FormQuality } from '../types';
import { Trophy, Activity, Brain } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

interface DashboardProps {
  session: WorkoutSession;
  onClose: () => void;
}

const COLORS = {
  [FormQuality.PERFECT]: '#10B981',
  [FormQuality.GOOD]: '#3B82F6',
  [FormQuality.ACCEPTABLE]: '#F59E0B',
  [FormQuality.POOR]: '#EF4444',
};

export const Dashboard: React.FC<DashboardProps> = ({ session, onClose }) => {
  const [aiFeedback, setAiFeedback] = useState<string>("");
  const [loadingFeedback, setLoadingFeedback] = useState(true);

  const qualityDistribution = session.reps.reduce((acc: any, rep) => {
    acc[rep.qualityLabel] = (acc[rep.qualityLabel] || 0) + 1;
    return acc;
  }, {});

  const pieData = Object.keys(qualityDistribution).map(key => ({
    name: key,
    value: qualityDistribution[key]
  }));

  const chartData = session.reps.map(r => ({
    rep: r.repNumber,
    quality: r.quality,
    duration: r.duration
  }));

  const perfectRepsCount = session.reps.filter(r => r.qualityLabel === FormQuality.PERFECT).length;
  const perfectPercent = Math.round((perfectRepsCount / session.totalReps) * 100) || 0;

  useEffect(() => {
    const fetchAiFeedback = async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: `Analyze this ${session.type} session and provide a short coaching insight.
            Stats: ${session.totalReps} total reps, ${perfectPercent}% perfect form, average score ${session.averageQuality.toFixed(1)}/100.
            Detailed logs: ${JSON.stringify(session.reps.map(r => ({ label: r.qualityLabel, feedback: r.feedback })))}
            Keep it professional, encouraging, and under 3 sentences.`,
          config: {
            systemInstruction: "You are an expert personal fitness coach. Analyze workout data to provide technical improvement tips and motivational feedback.",
          }
        });
        setAiFeedback(response.text || "Solid work! Keep focus on your range of motion.");
      } catch (err) {
        console.error("AI Coach error:", err);
        setAiFeedback(perfectPercent > 80 
          ? "Your consistency is outstanding. Your power delivery during the up-phase is stable. Focus on increasing your volume by 10% in the next session."
          : "A solid effort. I noticed your form started to dip slightly toward the end. Core engagement is key as you fatigue.");
      } finally {
        setLoadingFeedback(false);
      }
    };

    if (session.reps.length > 0) {
      fetchAiFeedback();
    } else {
      setAiFeedback("Start moving to see your AI Coach insights!");
      setLoadingFeedback(false);
    }
  }, [session, perfectPercent]);

  const activeTime = Math.max(0, Math.floor(((session.endTime || Date.now()) - session.startTime) / 1000));

  return (
    <div className="fixed inset-0 bg-[#0A0B10] z-50 overflow-y-auto p-4 md:p-12 animate-in fade-in slide-in-from-bottom-10 duration-700">
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-5xl font-black text-white tracking-tighter uppercase mb-2">SESSION COMPLETE</h1>
            <p className="text-gray-500 font-medium tracking-widest text-xs uppercase">{session.type} • {new Date(session.startTime).toDateString()}</p>
          </div>
          <button 
            onClick={onClose}
            className="px-10 py-4 bg-white text-black rounded-full font-bold hover:bg-gray-200 transition-all active:scale-95 shadow-[0_0_20px_rgba(255,255,255,0.1)]"
          >
            BACK TO HOME
          </button>
        </div>

        {/* Hero Result Card */}
        <div className="glass p-12 rounded-[3rem] border border-white/5 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-12 opacity-5 scale-150 rotate-12">
            <Trophy size={300} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 relative z-10">
            <div className="text-center md:text-left space-y-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Total Reps</span>
              <p className="text-7xl font-black text-white">{session.totalReps}</p>
            </div>
            <div className="text-center md:text-left space-y-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Perfect Form</span>
              <p className="text-7xl font-black text-emerald-400 neon-text">{perfectPercent}%</p>
            </div>
            <div className="text-center md:text-left space-y-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Active Time</span>
              <p className="text-7xl font-black text-blue-400">
                {activeTime}<span className="text-3xl text-gray-600">s</span>
              </p>
            </div>
            <div className="text-center md:text-left space-y-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Calories</span>
              <p className="text-7xl font-black text-orange-400">{(session.totalReps * 0.4).toFixed(1)}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="glass rounded-[2rem] p-8">
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-8 flex items-center gap-2">
              <Activity size={16} /> Performance Curve
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff10" />
                  <XAxis dataKey="rep" stroke="#4B5563" fontSize={10} />
                  <YAxis domain={[0, 100]} stroke="#4B5563" fontSize={10} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#111827', borderRadius: '12px', border: '1px solid #ffffff10' }}
                    itemStyle={{ color: '#fff' }}
                  />
                  <Line type="monotone" dataKey="quality" stroke="#10B981" strokeWidth={4} dot={{ r: 4, fill: '#10B981', strokeWidth: 0 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass rounded-[2rem] p-8">
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-8 flex items-center gap-2">
              <Brain size={16} /> Form Insight
            </h3>
            <div className="h-64 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[entry.name as FormQuality]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-3 ml-8">
                {pieData.map((entry) => (
                  <div key={entry.name} className="flex items-center text-xs">
                    <div className="w-2 h-2 rounded-full mr-3" style={{ backgroundColor: COLORS[entry.name as FormQuality] }} />
                    <span className="font-bold text-gray-400 uppercase tracking-widest">{entry.name}: {entry.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-emerald-400/10 border border-emerald-400/20 rounded-[2rem] p-10 flex items-start gap-8">
          <div className="w-16 h-16 bg-emerald-400 rounded-2xl flex items-center justify-center shrink-0 shadow-[0_0_20px_#34d39960]">
            <Brain size={32} className="text-black" />
          </div>
          <div className="space-y-4">
            <h4 className="text-2xl font-black text-white tracking-tight uppercase">AI Coach Feedback</h4>
            <div className="text-gray-400 leading-relaxed text-lg min-h-[3rem]">
              {loadingFeedback ? (
                <div className="flex items-center gap-3 text-emerald-400/60 animate-pulse">
                  <div className="w-2 h-2 bg-emerald-400 rounded-full" />
                  <span className="text-sm font-bold tracking-widest uppercase">Analyzing performance...</span>
                </div>
              ) : aiFeedback}
            </div>
            <div className="flex gap-4 pt-4">
              <div className="bg-white/5 border border-white/10 px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-widest text-emerald-400">
                PRO TIP: BREATHE ON THE WAY UP
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
