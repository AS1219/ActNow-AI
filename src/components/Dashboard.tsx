import React, { useState, useEffect } from "react";
import { useTasks } from "../context/TaskContext";
import { Task } from "../types";
import { 
  Clock, AlertCircle, PlayCircle, CheckCircle, Flame, CalendarDays, 
  Filter, Sparkles, Sun, CloudSun, Sunset, Moon, Zap, HelpCircle, 
  CheckSquare, ArrowRight, BookOpen, Lightbulb, Hourglass
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export const Dashboard: React.FC = () => {
  const { tasks, loading, updateTask, breakTask, breakingTaskId, toggleTaskCompletion } = useTasks();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [acknowledgedBriefing, setAcknowledgedBriefing] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  const CATEGORIES = ["Work", "Personal", "Health", "Errands", "Finance", "Other"];

  // Maintain ticking local time for real-time countdown updates
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 15000); // Update every 15 seconds for performance
    return () => clearInterval(timer);
  }, []);

  // Filter tasks by category if specified
  const categoryTasks = selectedCategory === "all" 
    ? tasks 
    : tasks.filter(t => t.category === selectedCategory);

  // Active tasks
  const activeTasks = categoryTasks.filter((t) => !t.completed);
  const completedTasksCount = categoryTasks.filter((t) => t.completed).length;

  // Overdue tasks
  const overdueTasks = activeTasks.filter((t) => {
    return new Date(t.deadline) < currentTime;
  });

  // Urgent tasks: High priority or due within 24 hours
  const urgentTasks = activeTasks.filter((t) => {
    const isHigh = t.priority === "high";
    const dueTime = new Date(t.deadline).getTime();
    const isDueWithin24h = dueTime - currentTime.getTime() > 0 && dueTime - currentTime.getTime() < 24 * 60 * 60 * 1000;
    return isHigh || isDueWithin24h;
  });

  // Today's focus: Tasks with deadline matching today's date
  const todayStr = currentTime.toISOString().split("T")[0];
  const todaysFocusTasks = activeTasks.filter((t) => {
    return t.deadline.startsWith(todayStr);
  });

  // Deadlines within 24 hours (for Urgent Action card)
  const tasksWithin24h = activeTasks.filter((t) => {
    const dueTime = new Date(t.deadline).getTime();
    const diffMs = dueTime - currentTime.getTime();
    // Include overdue tasks and tasks due in the next 24 hours
    return diffMs <= 24 * 60 * 60 * 1000;
  }).sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());

  const completionRate = categoryTasks.length > 0 ? Math.round((completedTasksCount / categoryTasks.length) * 100) : 0;

  // Dynamic Greeting based on current hours
  const getGreeting = () => {
    const hr = currentTime.getHours();
    if (hr < 12) return { text: "Good morning", icon: <Sun className="h-5 w-5 text-amber-400 animate-pulse" /> };
    if (hr < 17) return { text: "Good afternoon", icon: <CloudSun className="h-5 w-5 text-sky-400" /> };
    if (hr < 21) return { text: "Good evening", icon: <Sunset className="h-5 w-5 text-orange-400" /> };
    return { text: "Good night", icon: <Moon className="h-5 w-5 text-indigo-300" /> };
  };

  // Get next step details for a task
  const getClientSmartNextStep = (task: Task): string => {
    if (task.subtasks && task.subtasks.length > 0) {
      const nextIncomplete = task.subtasks.find(st => !st.completed);
      if (nextIncomplete) return nextIncomplete.title;
      return "All steps complete! Click done to finalize the task.";
    }

    // Local matching heuristics to return a high-quality immediate next step
    const lower = task.title.toLowerCase();
    if (lower.includes("code") || lower.includes("dev") || lower.includes("build") || lower.includes("bug") || lower.includes("fix") || lower.includes("api") || lower.includes("database") || lower.includes("react") || lower.includes("test")) {
      return `Define technical specifications & setup development workspace.`;
    }
    if (lower.includes("write") || lower.includes("doc") || lower.includes("essay") || lower.includes("report") || lower.includes("paper") || lower.includes("article") || lower.includes("blog")) {
      return `Outline the main concepts and structure your section headings.`;
    }
    if (lower.includes("study") || lower.includes("learn") || lower.includes("read") || lower.includes("course") || lower.includes("exam") || lower.includes("prep")) {
      return `Identify and organize the study resources and target chapters.`;
    }
    if (lower.includes("clean") || lower.includes("wash") || lower.includes("tidy") || lower.includes("laundry") || lower.includes("room") || lower.includes("house") || lower.includes("kitchen")) {
      return `Sort items, clear counters, and gather cleaning materials.`;
    }
    if (lower.includes("buy") || lower.includes("shop") || lower.includes("groceries") || lower.includes("order") || lower.includes("purchase")) {
      return `Draft a precise checklist of specific items to purchase.`;
    }
    if (lower.includes("call") || lower.includes("meet") || lower.includes("email") || lower.includes("sync") || lower.includes("contact") || lower.includes("talk")) {
      return `Outline the core agenda points or communication goals.`;
    }
    if (lower.includes("gym") || lower.includes("workout") || lower.includes("run") || lower.includes("exercise") || lower.includes("train") || lower.includes("stretch")) {
      return `Prep your athletic apparel, hydrate, and do a quick warm-up.`;
    }
    return `Analyze requirements and outline the first micro-step.`;
  };

  // Perform quick advance of subtasks/next step
  const handleCompleteNextStep = async (task: Task) => {
    if (task.subtasks && task.subtasks.length > 0) {
      const nextIncomplete = task.subtasks.find(st => !st.completed);
      if (nextIncomplete) {
        const updated = task.subtasks.map(st => 
          st.id === nextIncomplete.id ? { ...st, completed: true } : st
        );
        const allDone = updated.every(st => st.completed);
        await updateTask(task.id, { 
          subtasks: updated,
          completed: allDone ? true : task.completed 
        });
      }
    } else {
      // Initialize steps and mark first complete
      const lower = task.title.toLowerCase();
      let steps = [
        `Analyze requirements and prepare prerequisites.`,
        `Execute the core goals in a focused, uninterrupted time block.`,
        `Polish the details, review your work, and confirm completion.`
      ];
      if (lower.includes("code") || lower.includes("dev") || lower.includes("build") || lower.includes("bug") || lower.includes("fix") || lower.includes("api") || lower.includes("database") || lower.includes("react") || lower.includes("test")) {
        steps = [
          `Define technical specifications & setup development workspace.`,
          `Set up core modules, execute primary logic, and write code.`,
          `Run comprehensive local testing, verify functionality, and clean up.`
        ];
      } else if (lower.includes("write") || lower.includes("doc") || lower.includes("essay") || lower.includes("report") || lower.includes("paper") || lower.includes("article") || lower.includes("blog")) {
        steps = [
          `Outline main concepts, gather references, and structure headings.`,
          `Draft primary sections and write core paragraphs.`,
          `Review flow, edit for grammar, and format final output.`
        ];
      } else if (lower.includes("study") || lower.includes("learn") || lower.includes("read") || lower.includes("course") || lower.includes("exam") || lower.includes("prep")) {
        steps = [
          `Identify and gather study material or review chapters.`,
          `Actively read, summarize core concepts, and create key study highlights.`,
          `Self-test or practice active recall to lock in the information.`
        ];
      } else if (lower.includes("clean") || lower.includes("wash") || lower.includes("tidy") || lower.includes("laundry") || lower.includes("room") || lower.includes("house") || lower.includes("kitchen")) {
        steps = [
          `Sort items, clear counters, and organize physical spaces.`,
          `Carry out primary cleaning, washing, wiping, or sweeping.`,
          `Return tools to designated storage and enjoy a clean space.`
        ];
      } else if (lower.includes("buy") || lower.includes("shop") || lower.includes("groceries") || lower.includes("order") || lower.includes("purchase")) {
        steps = [
          `Draft a precise checklist of specific items needed.`,
          `Select the items at the store or order them online.`,
          `Check items off list and put them away in their proper places.`
        ];
      } else if (lower.includes("call") || lower.includes("meet") || lower.includes("email") || lower.includes("sync") || lower.includes("contact") || lower.includes("talk")) {
        steps = [
          `Outline critical points, questions, or updates you need to communicate.`,
          `Initiate the contact, join the meeting, or draft and send the message.`,
          `Note down action items or outcomes and set any necessary follow-ups.`
        ];
      } else if (lower.includes("gym") || lower.includes("workout") || lower.includes("run") || lower.includes("exercise") || lower.includes("train") || lower.includes("stretch")) {
        steps = [
          `Prepare athletic clothing and hydrate.`,
          `Perform the core routine or activity block focused on high-intensity output.`,
          `Cool down, stretch muscles, and note your progress.`
        ];
      }

      const formatted = steps.map((title, index) => ({
        id: `sub_init_${Date.now()}_${index}`,
        title,
        completed: index === 0 // Check the first step immediately
      }));

      await updateTask(task.id, { subtasks: formatted });
    }
  };

  // Helper: Format countdown remaining time
  const getRemainingTimeText = (deadlineStr: string) => {
    const diff = new Date(deadlineStr).getTime() - currentTime.getTime();
    const isPast = diff < 0;
    const absDiff = Math.abs(diff);

    const hours = Math.floor(absDiff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    const mins = Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60));

    if (isPast) {
      if (days > 0) return { text: `Overdue by ${days}d`, isUrgent: true };
      if (hours > 0) return { text: `Overdue by ${hours}h`, isUrgent: true };
      return { text: `Overdue by ${mins}m`, isUrgent: true };
    } else {
      if (days > 0) return { text: `Due in ${days}d`, isUrgent: days <= 1 };
      if (hours > 0) return { text: `Due in ${hours}h`, isUrgent: true };
      return { text: `Due in ${mins}m`, isUrgent: true };
    }
  };

  // Generate customized advice based on the task backlog
  const getBriefingContent = () => {
    const active = tasks.filter(t => !t.completed);
    const high = active.filter(t => t.priority === "high");
    const dueToday = active.filter(t => t.deadline.startsWith(todayStr));
    
    if (active.length === 0) {
      return {
        status: "Your backlog is completely clear!",
        summary: "You don't have any pending tasks right now. This is the perfect time to map out new ideas, clear your mind, or prepare for future priorities.",
        focus: "Recharging & Planning",
        productivityHack: "Take 15 minutes of quiet time to write down your top three personal or professional goals for the next month."
      };
    }

    let summary = "";
    let focus = "General Organization";

    // Category distribution
    const cats = active.map(t => t.category);
    const catCounts = cats.reduce((acc, c) => ({ ...acc, [c]: (acc[c] || 0) + 1 }), {} as Record<string, number>);
    const sortedCats = (Object.entries(catCounts) as [string, number][]).sort((a, b) => b[1] - a[1]);
    if (sortedCats.length > 0) {
      focus = sortedCats[0][0];
    }

    const overdueCount = active.filter(t => new Date(t.deadline) < currentTime).length;

    if (overdueCount > 0) {
      summary += `You have ${overdueCount} overdue task${overdueCount > 1 ? "s" : ""} that need urgent attention to unblock your pipeline. `;
    }

    if (dueToday.length > 0) {
      summary += `There ${dueToday.length === 1 ? "is 1 core task" : `are ${dueToday.length} tasks`} scheduled for today. `;
      const highToday = dueToday.filter(t => t.priority === "high");
      if (highToday.length > 0) {
        summary += `Your primary target must be "${highToday[0].title}", which is flagged as a critical priority. `;
      } else {
        summary += `Your focal task is "${dueToday[0].title}". `;
      }
    } else {
      summary += `No deadlines fall today, but you have ${active.length} active item${active.length > 1 ? "s" : ""} to work on. `;
      if (high.length > 0) {
        summary += `We recommend taking a slice out of "${high[0].title}" to reduce upcoming workload. `;
      }
    }

    if (sortedCats.length > 0) {
      summary += `Your current focal category is ${focus} (${sortedCats[0][1]} active item${sortedCats[0][1] > 1 ? "s" : ""}).`;
    }

    // Dynamic rotating hack based on stats
    let productivityHack = "Try the Pomodoro Technique: Work intensely for 25 minutes, then take a 5-minute break to stretch.";
    if (overdueCount > 0) {
      productivityHack = "Eat the Frog: Handle your single most challenging or overdue item first. Once done, the rest of your day will feel light.";
    } else if (high.length > 2) {
      productivityHack = "The Rule of 3: Focus on finishing exactly three high-value things today. Everything else is secondary noise.";
    } else if (focus === "Work") {
      productivityHack = "Time Blocking: Dedicate a solid 90-minute block for deep work. Shut down tabs, put your phone away, and create.";
    }

    return {
      status: overdueCount > 0 ? "Resolve blockers first" : "Your day is fully structured",
      summary,
      focus,
      productivityHack
    };
  };

  const briefing = getBriefingContent();
  const greeting = getGreeting();

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
  };

  return (
    <div className="space-y-6" id="dashboard-container">
      {/* Dynamic Morning Briefing & Personalized Header */}
      {!acknowledgedBriefing && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="relative overflow-hidden border border-sky-500/15 bg-gradient-to-br from-[#0e111a] via-[#121624] to-[#0c0e17] p-6 rounded-3xl shadow-2xl"
          id="morning-briefing-panel"
        >
          {/* Subtle background glows */}
          <div className="absolute top-0 right-0 -mr-12 -mt-12 h-48 w-48 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -ml-12 -mb-12 h-48 w-48 rounded-full bg-teal-500/5 blur-3xl pointer-events-none" />

          <div className="flex flex-col md:flex-row gap-6 justify-between items-start">
            <div className="space-y-4 flex-1">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-sky-500/10 rounded-xl border border-sky-500/20">
                  {greeting.icon}
                </div>
                <div>
                  <h2 className="text-lg md:text-xl font-bold text-white font-display flex items-center gap-1.5">
                    {greeting.text}, Action Planner!
                  </h2>
                  <p className="text-xs text-sky-400 font-mono font-medium uppercase tracking-wider">
                    Morning Briefing
                  </p>
                </div>
              </div>

              {/* Strict Requirement match: "Here's your plan for today based on your tasks." */}
              <div className="space-y-2">
                <p className="text-base font-bold text-slate-100 font-display">
                  Here's your plan for today based on your tasks.
                </p>
                <p className="text-sm text-slate-300 leading-relaxed max-w-4xl">
                  {briefing.summary}
                </p>
              </div>

              {/* Bento indicators inside briefing */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="flex items-center gap-3 p-3 bg-white/[0.02] border border-white/5 rounded-2xl">
                  <BookOpen className="h-4.5 w-4.5 text-sky-400 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Focus Hub</p>
                    <p className="text-xs font-bold text-slate-200">{briefing.focus}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 bg-white/[0.02] border border-white/5 rounded-2xl">
                  <Zap className="h-4.5 w-4.5 text-teal-400 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Energy Guideline</p>
                    <p className="text-xs font-bold text-slate-200">{briefing.status}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 bg-white/[0.02] border border-white/5 rounded-2xl">
                  <Lightbulb className="h-4.5 w-4.5 text-amber-400 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Strategy Hack</p>
                    <p className="text-xs text-slate-200 leading-snug truncate max-w-[180px]" title={briefing.productivityHack}>
                      {briefing.productivityHack}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => setAcknowledgedBriefing(true)}
              className="w-full md:w-auto px-5 py-3 text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 rounded-2xl transition duration-200 flex items-center justify-center gap-2 shadow-lg shadow-sky-600/10 cursor-pointer self-stretch md:self-start md:mt-2"
              id="acknowledge-briefing-btn"
            >
              <CheckCircle className="h-4 w-4" />
              Acknowledge Road Map
            </button>
          </div>
        </motion.div>
      )}

      {/* Agentic: Urgent Action Card Section (Triggers when deadlines are within 24 hours) */}
      {tasksWithin24h.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="border border-rose-500/20 bg-gradient-to-r from-[#1c0e12] via-[#1a1014] to-[#120a0c] p-6 rounded-3xl shadow-2xl relative overflow-hidden"
          id="urgent-action-section"
        >
          {/* Subtle warning backdrop gradient */}
          <div className="absolute top-0 right-0 -mr-16 -mt-16 h-36 w-36 rounded-full bg-rose-500/10 blur-3xl pointer-events-none animate-pulse" />
          
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-rose-500/10 pb-4 mb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                </span>
                <h3 className="text-base font-bold text-white font-display tracking-tight flex items-center gap-1.5">
                  🚨 Agentic Response Required: Urgent Actions Pending
                </h3>
              </div>
              <p className="text-xs text-rose-300/80 leading-relaxed">
                The agent has identified critical deadlines within the next 24 hours. Execute these recommended next steps immediately.
              </p>
            </div>
            
            <span className="bg-rose-500/15 text-rose-300 font-mono text-xs font-bold px-3 py-1 rounded-xl border border-rose-500/30 self-start md:self-center">
              {tasksWithin24h.length} Critical Task{tasksWithin24h.length > 1 ? "s" : ""}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tasksWithin24h.slice(0, 4).map((task) => {
              const remaining = getRemainingTimeText(task.deadline);
              const nextStep = getClientSmartNextStep(task);
              const isBreaking = breakingTaskId === task.id;

              return (
                <div 
                  key={task.id}
                  className="bg-[#1a0f12]/60 hover:bg-[#221317]/80 transition duration-200 p-4 rounded-2xl border border-rose-500/10 hover:border-rose-500/20 flex flex-col justify-between space-y-3.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-rose-400 uppercase tracking-widest font-mono">
                        {task.category} • {task.priority}
                      </span>
                      <span className="text-xs font-mono font-bold text-rose-400 flex items-center gap-1 bg-rose-500/10 px-2.5 py-0.5 rounded-full border border-rose-500/25">
                        <Clock className="h-3 w-3 text-rose-400 animate-spin" style={{ animationDuration: '4s' }} />
                        {remaining.text}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-white leading-snug font-display line-clamp-1">
                      {task.title}
                    </h4>
                    {task.description && (
                      <p className="text-xs text-slate-400 line-clamp-1">
                        {task.description}
                      </p>
                    )}
                  </div>

                  {/* Highlighted next step advice box */}
                  <div className="bg-[#291318]/50 border border-rose-500/15 rounded-xl p-3 flex items-start gap-2.5">
                    <PlayCircle className="h-4.5 w-4.5 text-rose-400 flex-shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-[9px] uppercase tracking-wider font-bold text-rose-300 font-mono">
                        Immediate Action Item:
                      </p>
                      <p className="text-xs text-slate-200 leading-relaxed font-medium">
                        {nextStep}
                      </p>
                    </div>
                  </div>

                  {/* Actions for next step */}
                  <div className="flex items-center gap-2 pt-1 border-t border-white/5">
                    <button
                      onClick={() => handleCompleteNextStep(task)}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-rose-950/40 hover:bg-rose-900/60 border border-rose-500/30 rounded-xl transition cursor-pointer"
                      id={`urgent-step-done-${task.id}`}
                    >
                      <CheckSquare className="h-3.5 w-3.5 text-rose-400" />
                      Step Completed
                    </button>

                    <button
                      onClick={() => breakTask(task.id)}
                      disabled={isBreaking}
                      className="flex items-center justify-center p-2 text-rose-300 hover:text-white bg-rose-500/5 hover:bg-rose-500/15 border border-rose-500/15 rounded-xl transition disabled:opacity-50"
                      title="Run Full AI Step Breakdown"
                      id={`urgent-step-break-${task.id}`}
                    >
                      <Sparkles className={`h-4 w-4 ${isBreaking ? "animate-spin text-rose-400" : ""}`} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Custom Focus Category Selection Bar */}
      <div className="flex flex-wrap items-center gap-1.5 md:gap-2 bg-[#10131a] p-2 rounded-2xl border border-white/5 w-full shadow-lg">
        <span className="text-xs font-bold text-slate-400 font-display pl-2 pr-1.5 flex items-center gap-1.5 border-r border-white/10 mr-1.5">
          <Filter className="h-3.5 w-3.5 text-sky-400" /> Focus Area:
        </span>
        <button
          onClick={() => setSelectedCategory("all")}
          className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all duration-200 cursor-pointer ${
            selectedCategory === "all"
              ? "bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-md"
              : "text-slate-400 hover:text-white hover:bg-white/5"
          }`}
          id="dashboard-filter-all"
        >
          All Areas
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all duration-200 cursor-pointer ${
              selectedCategory === cat
                ? "bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-md"
                : "text-slate-400 hover:text-white hover:bg-white/5"
            }`}
            id={`dashboard-filter-${cat.toLowerCase()}`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Modern Bento Grid KPI Metrics */}
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" 
        id="dashboard-stats-grid"
      >
        {/* KPI: Overdue Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-gradient-to-br from-[#1c0f12] to-[#120a0c] border border-rose-500/10 rounded-2xl p-5 flex items-center justify-between shadow-xl transition-all"
        >
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-rose-400/80 tracking-wider uppercase font-mono">Overdue Board</p>
            <p className="text-3xl font-black text-rose-500 font-display tracking-tight">
              {loading ? "..." : overdueTasks.length}
            </p>
            <p className="text-[10px] text-rose-400/60 font-mono">Missed original timeline</p>
          </div>
          <div className="p-3 bg-rose-500/10 text-rose-500 rounded-xl border border-rose-500/15 shadow-inner">
            <Flame className="h-5.5 w-5.5 animate-pulse" />
          </div>
        </motion.div>

        {/* KPI: Urgent Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-gradient-to-br from-[#1c140e] to-[#120e0a] border border-amber-500/10 rounded-2xl p-5 flex items-center justify-between shadow-xl transition-all"
        >
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-amber-400/80 tracking-wider uppercase font-mono">Urgent Block</p>
            <p className="text-3xl font-black text-amber-500 font-display tracking-tight">
              {loading ? "..." : urgentTasks.length}
            </p>
            <p className="text-[10px] text-amber-500/60 font-mono">Due soon or high priority</p>
          </div>
          <div className="p-3 bg-amber-500/10 text-amber-500 rounded-xl border border-amber-500/15 shadow-inner">
            <AlertCircle className="h-5.5 w-5.5" />
          </div>
        </motion.div>

        {/* KPI: Today's Focus Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-gradient-to-br from-[#0e161c] to-[#0a1012] border border-sky-500/10 rounded-2xl p-5 flex items-center justify-between shadow-xl transition-all"
        >
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-sky-400/80 tracking-wider uppercase font-mono">Today's Targets</p>
            <p className="text-3xl font-black text-sky-400 font-display tracking-tight">
              {loading ? "..." : todaysFocusTasks.length}
            </p>
            <p className="text-[10px] text-sky-400/60 font-mono">Due today ({todayStr})</p>
          </div>
          <div className="p-3 bg-sky-500/10 text-sky-400 rounded-xl border border-sky-500/15 shadow-inner">
            <CalendarDays className="h-5.5 w-5.5" />
          </div>
        </motion.div>

        {/* KPI: Progress Rate Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-gradient-to-br from-[#0e1815] to-[#0a1210] border border-teal-500/10 rounded-2xl p-5 flex items-center justify-between shadow-xl transition-all"
        >
          <div className="space-y-1.5 flex-1 pr-2">
            <p className="text-[10px] font-bold text-teal-400/80 tracking-wider uppercase font-mono">Completed Output</p>
            <div className="flex items-baseline gap-1.5">
              <p className="text-3xl font-black text-teal-400 font-display tracking-tight">
                {loading ? "..." : `${completionRate}%`}
              </p>
              <span className="text-[9px] text-slate-500 font-mono">({completedTasksCount} done)</span>
            </div>
            
            {/* Smooth mini progress track */}
            <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-teal-400 h-full rounded-full transition-all duration-700 ease-out" 
                style={{ width: `${completionRate}%` }} 
              />
            </div>
          </div>
          <div className="p-3 bg-teal-500/10 text-teal-400 rounded-xl border border-teal-500/15 shadow-inner">
            <CheckCircle className="h-5.5 w-5.5" />
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};
