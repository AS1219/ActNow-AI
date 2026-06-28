import React, { useState } from "react";
import { useTasks } from "../context/TaskContext";
import { Task, Subtask } from "../types";
import { 
  Plus, Search, Filter, Calendar, AlertCircle, Trash2, 
  Sparkles, CheckSquare, Square, CheckCircle2, ChevronDown, ChevronUp, Clock, Info, Repeat
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const CATEGORIES = ["Work", "Personal", "Health", "Errands", "Finance", "Other"];
const PRIORITIES: ("low" | "medium" | "high")[] = ["low", "medium", "high"];

export const TaskList: React.FC = () => {
  const { 
    tasks, 
    createTask, 
    toggleTaskCompletion, 
    updateTaskPriority, 
    updateTask, 
    deleteTask, 
    breakTask, 
    breakingTaskId 
  } = useTasks();

  // Task creation state
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const [category, setCategory] = useState("Work");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [description, setDescription] = useState("");
  const [recurrence, setRecurrence] = useState<"none" | "daily" | "weekly" | "monthly">("none");

  // Filters state
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "completed">("active");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  // Expanded task detail cards (for subtasks/explanations)
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedTaskIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !deadline) return;

    try {
      await createTask({
        title,
        deadline,
        category,
        priority,
        description,
        recurrence
      });
      // Reset
      setTitle("");
      setDeadline("");
      setCategory("Work");
      setPriority("medium");
      setDescription("");
      setRecurrence("none");
      setShowAddForm(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleSubtask = async (task: Task, subtaskId: string) => {
    if (!task.subtasks) return;
    const updatedSubtasks = task.subtasks.map((st) => 
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    );
    await updateTask(task.id, { subtasks: updatedSubtasks });
  };

  // Helper: Format countdown remaining time
  const getRemainingTimeText = (deadlineStr: string) => {
    const diff = new Date(deadlineStr).getTime() - new Date().getTime();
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

  // Filter tasks
  const filteredTasks = tasks.filter((task) => {
    const matchesSearch = task.title.toLowerCase().includes(search.toLowerCase()) || 
                          (task.description && task.description.toLowerCase().includes(search.toLowerCase()));
    
    const matchesStatus = statusFilter === "all" || 
                          (statusFilter === "active" && !task.completed) || 
                          (statusFilter === "completed" && task.completed);
    
    const matchesCategory = categoryFilter === "all" || task.category === categoryFilter;
    const matchesPriority = priorityFilter === "all" || task.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesCategory && matchesPriority;
  });

  return (
    <div className="space-y-6" id="task-list-section">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-white font-display flex items-center gap-2">
          Your Productivity Backlog
          <span className="text-xs bg-slate-800 text-slate-400 font-mono px-2.5 py-1 rounded-full border border-slate-700/50">
            {filteredTasks.length} tasks
          </span>
        </h2>
        
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-xl transition shadow-lg shadow-sky-500/10"
          id="toggle-add-task-btn"
        >
          <Plus className="h-4 w-4" /> Add Task
        </button>
      </div>

      {/* Add Task Form */}
      <AnimatePresence>
        {showAddForm && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleCreateTask}
            className="overflow-hidden glass-panel p-5 space-y-4 shadow-xl border-white/10"
            id="add-task-form"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 font-display">Task Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Finalize project slide deck"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 focus:border-sky-500/50 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-600 outline-none transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 font-display">Deadline *</label>
                <input
                  type="datetime-local"
                  required
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 focus:border-sky-500/50 rounded-xl px-4 py-2.5 text-sm text-white outline-none transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 font-display">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 focus:border-sky-500/50 rounded-xl px-4 py-2.5 text-sm text-white outline-none transition"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-[#191b22]">{cat}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 font-display">Repeat (Recurrence)</label>
                <select
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as any)}
                  className="w-full bg-black/40 border border-white/10 focus:border-sky-500/50 rounded-xl px-4 py-2.5 text-sm text-white outline-none transition"
                >
                  <option value="none" className="bg-[#191b22]">No repeat</option>
                  <option value="daily" className="bg-[#191b22]">Daily</option>
                  <option value="weekly" className="bg-[#191b22]">Weekly</option>
                  <option value="monthly" className="bg-[#191b22]">Monthly</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 font-display">Priority</label>
                <div className="grid grid-cols-3 gap-2">
                  {PRIORITIES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`py-2 text-xs font-semibold rounded-xl border transition capitalize ${
                        priority === p 
                          ? p === "high" 
                            ? "bg-rose-500/10 text-rose-400 border-rose-500/40"
                            : p === "medium"
                              ? "bg-amber-500/10 text-amber-400 border-amber-500/40"
                              : "bg-sky-500/10 text-sky-400 border-sky-500/40"
                          : "bg-black/40 text-slate-400 border-white/10 hover:border-white/20"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400 font-display">Description (Optional)</label>
              <textarea
                placeholder="Any special details or requirements..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="w-full bg-black/40 border border-white/10 focus:border-sky-500/50 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-600 outline-none transition resize-none"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-white/5">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-xl transition"
              >
                Save Task
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filters Bar */}
      <div className="glass-panel p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-white/5">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-black/40 border border-white/10 focus:border-sky-500/50 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-600 outline-none transition"
          />
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-2 bg-black/30 border border-white/10 rounded-xl px-3 py-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-slate-500" />
          <select
            value={statusFilter}
            onChange={(e: any) => setStatusFilter(e.target.value)}
            className="bg-transparent text-xs text-slate-300 w-full outline-none focus:ring-0 border-0"
          >
            <option value="all" className="bg-[#191b22]">All Statuses</option>
            <option value="active" className="bg-[#191b22]">Active Tasks</option>
            <option value="completed" className="bg-[#191b22]">Completed</option>
          </select>
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-2 bg-black/30 border border-white/10 rounded-xl px-3 py-1.5">
          <Filter className="h-3.5 w-3.5 text-slate-500" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-transparent text-xs text-slate-300 w-full outline-none focus:ring-0 border-0"
          >
            <option value="all" className="bg-[#191b22]">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat} className="bg-[#191b22]">{cat}</option>
            ))}
          </select>
        </div>

        {/* Priority Filter */}
        <div className="flex items-center gap-2 bg-black/30 border border-white/10 rounded-xl px-3 py-1.5">
          <AlertCircle className="h-3.5 w-3.5 text-slate-500" />
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-transparent text-xs text-slate-300 w-full outline-none focus:ring-0 border-0"
          >
            <option value="all" className="bg-[#191b22]">All Priorities</option>
            <option value="high" className="bg-[#191b22]">High Priority</option>
            <option value="medium" className="bg-[#191b22]">Medium Priority</option>
            <option value="low" className="bg-[#191b22]">Low Priority</option>
          </select>
        </div>
      </div>

      {/* Task List Rendering */}
      <div className="space-y-3" id="task-cards-container">
        {filteredTasks.length === 0 ? (
          <div className="text-center py-12 rounded-2xl border border-dashed border-slate-800 bg-slate-900/10">
            <Calendar className="mx-auto h-8 w-8 text-slate-600 mb-3" />
            <p className="text-sm font-semibold text-slate-400 font-display">No tasks found</p>
            <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1 leading-relaxed">
              Try adjusting your search filters or click "Add Task" to create your first action item.
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const isExpanded = !!expandedTaskIds[task.id];
            const remaining = getRemainingTimeText(task.deadline);
            const isOverdue = new Date(task.deadline) < new Date();

            return (
              <motion.div
                key={task.id}
                layout
                className={`group rounded-2xl border transition shadow-sm ${
                  task.completed 
                    ? "border-white/5 bg-black/20 opacity-60" 
                    : isOverdue
                      ? "card-urgent"
                      : task.priority === "high"
                        ? "border-sky-500/30 bg-sky-500/5"
                        : "glass-panel bg-white/[0.02]"
                }`}
              >
                <div className="p-4 flex items-start gap-3 md:gap-4">
                  {/* Complete Checkbox */}
                  <button
                    onClick={() => toggleTaskCompletion(task.id, !task.completed)}
                    className={`mt-0.5 p-1 rounded-lg transition duration-150 ${
                      task.completed 
                        ? "text-sky-400 bg-sky-500/10" 
                        : "text-slate-500 hover:text-white bg-white/5 hover:bg-white/10"
                    }`}
                    id={`complete-task-${task.id}`}
                  >
                    {task.completed ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5" />}
                  </button>

                  {/* Body details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      {/* Priority pill */}
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider font-mono ${
                        task.priority === "high" 
                          ? "bg-rose-500/15 text-rose-400 border border-rose-500/20" 
                          : task.priority === "medium"
                            ? "bg-amber-500/15 text-amber-400 border border-amber-500/20"
                            : "bg-teal-500/15 text-teal-400 border border-teal-500/20"
                      }`}>
                        {task.priority}
                      </span>

                      {/* Category pill */}
                      <span className="text-[10px] font-semibold text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded-full">
                        {task.category}
                      </span>

                      {/* Recurrence pill */}
                      {task.recurrence && task.recurrence !== 'none' && (
                        <span className="text-[10px] font-semibold text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded-full flex items-center gap-1 font-mono uppercase">
                          <Repeat className="h-3 w-3 text-sky-400" />
                          {task.recurrence}
                        </span>
                      )}

                      {/* Remaining countdown */}
                      {!task.completed && (
                        <span className={`text-xs font-medium font-mono flex items-center gap-1 ${
                          remaining.isUrgent ? "text-rose-500 animate-pulse font-semibold" : "text-slate-400"
                        }`}>
                          <Clock className="h-3.5 w-3.5" />
                          {remaining.text}
                        </span>
                      )}
                    </div>

                    <h3 className={`text-sm md:text-base font-bold font-display text-white ${
                      task.completed ? "line-through text-slate-500 font-normal" : ""
                    }`}>
                      {task.title}
                    </h3>

                    {task.description && (
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                        {task.description}
                      </p>
                    )}

                    {/* AI explanation of WHY urgent */}
                    {task.whyUrgent && !task.completed && (
                      <div className="mt-3 bg-sky-950/20 border border-sky-500/10 rounded-xl p-3 flex gap-2">
                        <Info className="h-4 w-4 text-sky-400 flex-shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <p className="text-[10px] uppercase tracking-wider font-semibold font-display text-sky-400">
                            AI Context
                          </p>
                          <p className="text-xs text-slate-300 leading-relaxed italic">
                            "{task.whyUrgent}"
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Subtasks view */}
                    {isExpanded && task.subtasks && task.subtasks.length > 0 && (
                      <div className="mt-4 border-t border-slate-800/80 pt-3 space-y-2">
                        <div className="flex items-center justify-between mb-1.5">
                          <h4 className="text-[11px] uppercase tracking-wider font-bold font-display text-slate-400">
                            Action steps breakdown
                          </h4>
                          <span className="text-[10px] font-mono text-slate-500">
                            {task.subtasks.filter(s => s.completed).length} / {task.subtasks.length} Completed
                          </span>
                        </div>
                        <div className="space-y-2">
                          {task.subtasks.map((st) => (
                            <div 
                              key={st.id} 
                              onClick={() => handleToggleSubtask(task, st.id)}
                              className="flex items-center gap-2.5 p-2 rounded-lg bg-slate-950/40 hover:bg-slate-950/80 cursor-pointer border border-slate-900 transition"
                            >
                              <button className={`p-0.5 rounded ${st.completed ? "text-teal-400" : "text-slate-600"}`}>
                                {st.completed ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                              </button>
                              <span className={`text-xs text-slate-300 ${st.completed ? "line-through text-slate-500" : ""}`}>
                                {st.title}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions column */}
                  <div className="flex items-center gap-1.5 self-center">
                    {/* Expand/Collapse subtasks (if any exist) */}
                    {task.subtasks && task.subtasks.length > 0 && (
                      <button
                        onClick={() => toggleExpand(task.id)}
                        className="p-2 text-slate-400 hover:text-white hover:bg-slate-800/60 rounded-xl transition"
                      >
                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                    )}

                    {/* Break down task via AI */}
                    {!task.completed && (!task.subtasks || task.subtasks.length === 0) && (
                      <button
                        onClick={() => {
                          breakTask(task.id);
                          setExpandedTaskIds(prev => ({ ...prev, [task.id]: true }));
                        }}
                        disabled={breakingTaskId === task.id}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/20 disabled:opacity-40 rounded-xl transition"
                        title="Analyze task & break into microsteps with AI"
                        id={`break-task-btn-${task.id}`}
                      >
                        <Sparkles className={`h-3.5 w-3.5 ${breakingTaskId === task.id ? "animate-spin" : ""}`} />
                        {breakingTaskId === task.id ? "Analyzing..." : "Break Down"}
                      </button>
                    )}

                    {/* Delete button */}
                    <button
                      onClick={() => deleteTask(task.id)}
                      className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl opacity-0 group-hover:opacity-100 transition duration-150"
                      title="Delete task"
                      id={`delete-task-btn-${task.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
};
