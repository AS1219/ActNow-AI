import React, { useState, useEffect } from "react";
import { useTasks } from "../context/TaskContext";
import { Calendar, Clock, BookOpen, CheckSquare, Sparkles, AlertCircle, ArrowRight } from "lucide-react";
import { motion } from "motion/react";

export const DailyPlanView: React.FC = () => {
  const { currentPlan, planMyDay, getPlanForDate, tasks, planning } = useTasks();
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [loadedPlan, setLoadedPlan] = useState(currentPlan);

  useEffect(() => {
    setLoadedPlan(currentPlan);
  }, [currentPlan]);

  // Handle changing dates manually
  const handleDateChange = async (dateStr: string) => {
    setSelectedDate(dateStr);
    const plan = await getPlanForDate(dateStr);
    setLoadedPlan(plan);
  };

  const handlePlanMyDay = async () => {
    await planMyDay(selectedDate);
  };

  return (
    <div className="glass-panel p-5 space-y-6 border-white/5" id="daily-plan-panel">
      {/* Header controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/5 pb-5">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white font-display flex items-center gap-2">
            <Calendar className="h-5 w-5 text-sky-400" /> Daily Action Planner
          </h2>
          <p className="text-xs text-slate-400">
            Let Gemini construct a balanced schedule & strategy using current tasks.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="bg-black/40 border border-white/10 focus:border-sky-500/50 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none"
          />

          <button
            onClick={handlePlanMyDay}
            disabled={planning || tasks.filter(t => !t.completed).length === 0}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 rounded-xl transition shadow-lg shadow-sky-500/5"
            id="generate-daily-plan-btn"
          >
            <Sparkles className={`h-3.5 w-3.5 ${planning ? "animate-spin" : ""}`} />
            {planning ? "Constructing..." : "Plan My Day"}
          </button>
        </div>
      </div>

      {/* Main planner content */}
      {loadedPlan ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Schedule / Timeline column */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider font-display text-slate-400 flex items-center gap-2">
              <Clock className="h-4 w-4 text-slate-500" /> Suggested Timeline
            </h3>

            <div className="relative border-l border-white/10 ml-3 pl-5 space-y-6 py-2">
              {loadedPlan.schedule.map((slot, index) => {
                const matchedTask = slot.taskId ? tasks.find(t => t.id === slot.taskId) : null;
                
                return (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="relative"
                  >
                    {/* Circle Node indicator */}
                    <div className={`absolute -left-[26px] top-1.5 h-3 w-3 rounded-full border border-[#050507] ${
                      matchedTask 
                        ? matchedTask.completed 
                          ? "bg-sky-400" 
                          : "bg-sky-500 animate-pulse" 
                        : "bg-slate-700"
                    }`} />

                    <div className="glass-panel bg-white/[0.01] border-white/5 p-3.5 space-y-1">
                      <span className="text-[10px] font-mono font-bold text-sky-400 tracking-wider">
                        {slot.time}
                      </span>
                      <h4 className="text-sm font-bold text-white leading-snug">
                        {matchedTask ? matchedTask.title : slot.notes}
                      </h4>
                      {matchedTask && (
                        <p className="text-xs text-slate-400">
                          Focus Detail: {slot.notes}
                        </p>
                      )}
                      {matchedTask && (
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase font-bold ${
                            matchedTask.priority === 'high' ? 'bg-rose-500/20 text-rose-300' : 'bg-white/5 text-slate-400'
                          }`}>
                            {matchedTask.priority}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {matchedTask.category}
                          </span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Guidelines / Strategic column */}
          <div className="space-y-5">
            {/* Strategy Card */}
            <div className="glass-panel bg-sky-500/5 border-sky-500/30 p-5 space-y-3 shadow-lg">
              <h3 className="text-xs font-bold uppercase tracking-wider font-display text-sky-400 flex items-center gap-2">
                <BookOpen className="h-4 w-4" /> Agent Strategy
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed italic">
                "{loadedPlan.notes}"
              </p>
            </div>

            {/* Prioritized action check list */}
            {loadedPlan.prioritizedTaskIds && loadedPlan.prioritizedTaskIds.length > 0 && (
              <div className="glass-panel bg-[#191b22]/40 p-5 space-y-3 border-white/5">
                <h3 className="text-xs font-bold uppercase tracking-wider font-display text-slate-400 flex items-center gap-1.5">
                  <CheckSquare className="h-4 w-4 text-slate-500" /> Daily Priorities order
                </h3>
                <div className="space-y-2">
                  {loadedPlan.prioritizedTaskIds.map((taskId, index) => {
                    const matchedTask = tasks.find(t => t.id === taskId);
                    if (!matchedTask) return null;

                    return (
                      <div key={taskId} className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-slate-500 w-4">{index + 1}.</span>
                        <span className={`truncate flex-1 ${matchedTask.completed ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                          {matchedTask.title}
                        </span>
                        {matchedTask.completed && (
                          <span className="text-[9px] font-semibold text-sky-400 bg-sky-500/10 px-1.5 py-0.5 rounded">
                            Done
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="text-center py-12 rounded-2xl border border-dashed border-white/5 bg-white/[0.01]">
          <Sparkles className="mx-auto h-8 w-8 text-sky-500/40 mb-3 animate-pulse" />
          <p className="text-sm font-semibold text-slate-400 font-display">No plan generated for this date</p>
          <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1 leading-relaxed">
            {tasks.filter(t => !t.completed).length === 0 
              ? "Add some active tasks first before asking the agent to plan your schedule!"
              : "Generate a custom daily roadmap with hourly scheduling blocks and advice."}
          </p>
        </div>
      )}
    </div>
  );
};
