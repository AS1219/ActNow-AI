import React, { useState, useEffect } from "react";
import { TaskProvider, useTasks } from "./context/TaskContext";
import { Dashboard } from "./components/Dashboard";
import { TaskList } from "./components/TaskList";
import { DailyPlanView } from "./components/DailyPlanView";
import { ChatPanel } from "./components/ChatPanel";
import { NudgeBanner } from "./components/NudgeBanner";
import { 
  Zap, Calendar, LayoutDashboard, MessageSquareCode, 
  Clock, Sparkles, CheckCircle2, ChevronRight, ListTodo 
} from "lucide-react";
import { motion } from "motion/react";

function MainAppContent() {
  const { tasks, loading } = useTasks();
  const [activeTab, setActiveTab] = useState<"backlog" | "plan">("backlog");
  const [currentTime, setCurrentTime] = useState(new Date());

  // Real-time Clock update
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const totalActiveTasks = tasks.filter((t) => !t.completed).length;

  return (
    <div className="min-h-screen bg-[#050507] text-[#e2e8f0] flex flex-col font-sans" id="actnow-root-app">
      {/* Decorative top-bar */}
      <div className="h-1 w-full bg-gradient-to-r from-sky-500 via-teal-400 to-indigo-500" />

      {/* Main Container */}
      <div className="max-w-7xl w-full mx-auto p-4 md:p-6 lg:p-8 flex-1 flex flex-col space-y-6">
        {/* Navigation & Header */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-white/5 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-sky-500 rounded-lg flex items-center justify-center">
                <div className="w-4 h-4 bg-white rounded-sm rotate-45"></div>
              </div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent font-display">
                ActNow AI
              </h1>
              <span className="text-[10px] bg-sky-500/10 text-sky-300 font-bold border border-sky-500/20 px-2 py-0.5 rounded-full font-mono uppercase">
                v1.1 Stable
              </span>
            </div>
            <p className="text-xs md:text-sm text-slate-400 leading-relaxed max-w-xl">
              An autonomous productivity assistant that plans, prioritizes, and breaks down your daily tasks in real-time.
            </p>
          </div>

          {/* Live System Indicators */}
          <div className="flex items-center gap-3 bg-[#191b22]/60 backdrop-blur-md border border-white/10 px-4 py-2 rounded-2xl self-start md:self-center font-mono">
            <Clock className="h-4 w-4 text-sky-400" />
            <div className="text-right">
              <p className="text-xs font-bold text-slate-200">
                {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </p>
              <p className="text-[9px] text-slate-500 uppercase font-semibold">
                {currentTime.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
              </p>
            </div>
          </div>
        </header>

        {/* Proactive Smart Nudge Banner */}
        <NudgeBanner />

        {/* KPI Metrics Dashboard */}
        <Dashboard />

        {/* Master Dashboard Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Workspace Column (TaskList & PlanView) */}
          <main className="lg:col-span-8 space-y-5">
            {/* View Switching Tabs bar */}
            <div className="bg-[#191b22]/50 p-1.5 rounded-2xl border border-white/5 flex items-center gap-2">
              <button
                onClick={() => setActiveTab("backlog")}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold font-display rounded-xl transition-all duration-200 ${
                  activeTab === "backlog"
                    ? "bg-sky-500/10 text-sky-400 border border-sky-500/30 shadow-inner"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
                id="tab-backlog-btn"
              >
                <ListTodo className="h-4 w-4" />
                Backlog Board
                {totalActiveTasks > 0 && (
                  <span className="bg-sky-500/25 text-sky-300 font-mono text-[9px] px-1.5 py-0.5 rounded-full">
                    {totalActiveTasks}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("plan")}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold font-display rounded-xl transition-all duration-200 ${
                  activeTab === "plan"
                    ? "bg-sky-500/10 text-sky-400 border border-sky-500/30 shadow-inner"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
                id="tab-daily-plan-btn"
              >
                <Calendar className="h-4 w-4" />
                Daily action timeline
              </button>
            </div>

            {/* Tab Panel content */}
            <div className="glass-panel p-5 min-h-[500px]">
              {activeTab === "backlog" ? <TaskList /> : <DailyPlanView />}
            </div>
          </main>

          {/* AI Companion Floating/Sidebar Column */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="space-y-1.5 px-1">
              <h3 className="text-xs font-bold uppercase tracking-wider font-display text-slate-400 flex items-center gap-1.5">
                <MessageSquareCode className="h-4 w-4 text-sky-400" /> Chat Companion
              </h3>
              <p className="text-[11px] text-slate-500 leading-snug">
                Ask questions, build/schedule tasks dynamically, or get immediate optimization strategy.
              </p>
            </div>
            
            <ChatPanel />
          </aside>
        </div>
      </div>

      {/* Subtle footer */}
      <footer className="border-t border-white/5 bg-[#050507] py-5 text-center text-[11px] font-mono text-slate-600">
        <p>ActNow AI Productivity Engine © 2026 • Powered by Gemini Flash 2.5 & Google Firestore</p>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <TaskProvider>
      <MainAppContent />
    </TaskProvider>
  );
}
