import React, { useState, useEffect } from "react";
import { useTasks } from "../context/TaskContext";
import { motion, AnimatePresence } from "motion/react";
import { Zap, Sparkles, AlertTriangle, ArrowRight, CheckCircle2, Clock } from "lucide-react";

export const NudgeBanner: React.FC = () => {
  const { suggestedNext, tasks, toggleTaskCompletion, suggesting } = useTasks();
  const [dismissed, setDismissed] = useState(false);

  // Reset dismissal when suggestion changes
  useEffect(() => {
    setDismissed(false);
  }, [suggestedNext?.taskId]);

  if (dismissed || !suggestedNext || !suggestedNext.taskId) return null;

  const suggestedTask = tasks.find((t) => t.id === suggestedNext.taskId);
  if (!suggestedTask || suggestedTask.completed) return null;

  const isOverdue = new Date(suggestedTask.deadline) < new Date();

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="relative overflow-hidden glass-panel ai-glow border-sky-500/20 p-5 shadow-2xl backdrop-blur-md"
        id="nudge-banner-container"
      >
        {/* Glow effect */}
        <div className="absolute top-0 right-0 -mr-16 -mt-16 h-32 w-32 rounded-full bg-sky-500/10 blur-2xl" />

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-xl flex-shrink-0 ${isOverdue ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" : "bg-sky-500/10 text-sky-400 border border-sky-500/20"}`}>
              {isOverdue ? <AlertTriangle className="h-6 w-6 animate-pulse" /> : <Sparkles className="h-6 w-6 animate-pulse" />}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tracking-wider uppercase text-sky-400 font-display flex items-center gap-1">
                  <Zap className="h-3 w-3 fill-sky-400 animate-pulse" /> Proactive Agent suggestion
                </span>
                {isOverdue && (
                  <span className="bg-rose-500/20 text-rose-300 text-[10px] px-2 py-0.5 rounded-full font-medium border border-rose-500/30">
                    Overdue
                  </span>
                )}
              </div>
              <h4 className="text-base font-bold text-white font-display">
                {suggestedNext.nudge}
              </h4>
              <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
                {suggestedNext.reason}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0 self-end md:self-center">
            <button
              onClick={() => toggleTaskCompletion(suggestedTask.id, true)}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 rounded-xl transition duration-200"
              id="nudge-complete-btn"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Mark Done
            </button>
            <button
              onClick={() => setDismissed(true)}
              className="px-3 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition duration-200"
              id="nudge-dismiss-btn"
            >
              Dismiss
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
