import React, { createContext, useContext, useState, useEffect } from "react";
import { 
  collection, 
  query, 
  onSnapshot, 
  orderBy,
  doc,
  addDoc,
  updateDoc,
  deleteDoc
} from "firebase/firestore";
import { db } from "../firebase";
import { Task, DailyPlan } from "../types";
import { OperationType, handleFirestoreError } from "../taskDb";


interface TaskContextType {
  tasks: Task[];
  loading: boolean;
  createTask: (task: Omit<Task, "id" | "createdAt" | "completed">) => Promise<void>;
  toggleTaskCompletion: (id: string, completed: boolean) => Promise<void>;
  updateTaskPriority: (id: string, priority: "low" | "medium" | "high") => Promise<void>;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  breakTask: (id: string) => Promise<void>;
  planMyDay: (date: string) => Promise<void>;
  getPlanForDate: (date: string) => Promise<DailyPlan | null>;
  currentPlan: DailyPlan | null;
  suggestedNext: { taskId: string; reason: string; nudge: string } | null;
  fetchSuggestion: () => Promise<void>;
  suggesting: boolean;
  breakingTaskId: string | null;
  planning: boolean;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

const TASKS_COLLECTION = "tasks";

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPlan, setCurrentPlan] = useState<DailyPlan | null>(null);
  const [suggestedNext, setSuggestedNext] = useState<{ taskId: string; reason: string; nudge: string } | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [breakingTaskId, setBreakingTaskId] = useState<string | null>(null);
  const [planning, setPlanning] = useState(false);

  // Synchronize tasks with Firestore in real-time
  useEffect(() => {
    const q = query(collection(db, TASKS_COLLECTION), orderBy("createdAt", "desc"));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const taskList: Task[] = [];
      snapshot.forEach((docSnap) => {
        taskList.push({
          id: docSnap.id,
          ...docSnap.data()
        } as Task);
      });
      setTasks(taskList);
      setLoading(false);
    }, (error) => {
      console.error("Firestore subscription error:", error);
      setLoading(false);
      handleFirestoreError(error, OperationType.GET, TASKS_COLLECTION);
    });

    return () => unsubscribe();
  }, []);

  // Fetch proactive suggestion automatically or on demand
  const fetchSuggestion = async () => {
    if (tasks.length === 0) {
      setSuggestedNext(null);
      return;
    }
    setSuggesting(true);
    try {
      const response = await fetch("/api/suggest-next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tasks,
          currentTime: new Date().toISOString()
        })
      });
      if (response.ok) {
        const data = await response.json();
        setSuggestedNext(data);
      }
    } catch (error) {
      console.error("Error fetching suggestions:", error);
    } finally {
      setSuggesting(false);
    }
  };

  // Trigger suggestion update whenever task list changes significantly (e.g. lengths, completions)
  useEffect(() => {
    const activeTasksCount = tasks.filter(t => !t.completed).length;
    if (activeTasksCount > 0) {
      const timer = setTimeout(() => {
        fetchSuggestion();
      }, 1000); // Debounce fetch
      return () => clearTimeout(timer);
    } else {
      setSuggestedNext(null);
    }
  }, [tasks.length, tasks.filter(t => t.completed).length]);

  // Create a new task
  const createTask = async (taskData: Omit<Task, "id" | "createdAt" | "completed">) => {
    try {
      const now = new Date().toISOString();
      await addDoc(collection(db, TASKS_COLLECTION), {
        ...taskData,
        completed: false,
        subtasks: [],
        createdAt: now
      });
    } catch (error) {
      console.error("Error creating task in Firestore:", error);
      handleFirestoreError(error, OperationType.WRITE, TASKS_COLLECTION);
    }
  };

  const calculateNextOccurrence = (currentDeadline: string, recurrence: 'daily' | 'weekly' | 'monthly'): string => {
    const date = new Date(currentDeadline);
    if (isNaN(date.getTime())) {
      const fallback = new Date();
      fallback.setDate(fallback.getDate() + 1);
      return fallback.toISOString().slice(0, 16);
    }

    if (recurrence === 'daily') {
      date.setDate(date.getDate() + 1);
    } else if (recurrence === 'weekly') {
      date.setDate(date.getDate() + 7);
    } else if (recurrence === 'monthly') {
      date.setMonth(date.getMonth() + 1);
    }

    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const hh = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');

    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
  };

  // Toggle task completion
  const toggleTaskCompletion = async (id: string, completed: boolean) => {
    try {
      const task = tasks.find(t => t.id === id);
      const taskRef = doc(db, TASKS_COLLECTION, id);
      await updateDoc(taskRef, { completed });

      if (task && completed && !task.completed && task.recurrence && task.recurrence !== 'none') {
        const nextDeadline = calculateNextOccurrence(task.deadline, task.recurrence);
        const freshSubtasks = task.subtasks ? task.subtasks.map(st => ({
          ...st,
          completed: false
        })) : [];

        const now = new Date().toISOString();
        await addDoc(collection(db, TASKS_COLLECTION), {
          title: task.title,
          description: task.description || "",
          category: task.category,
          priority: task.priority,
          deadline: nextDeadline,
          recurrence: task.recurrence,
          completed: false,
          subtasks: freshSubtasks,
          whyUrgent: task.whyUrgent || "",
          createdAt: now
        });
      }
    } catch (error) {
      console.error("Error toggling task completion:", error);
      handleFirestoreError(error, OperationType.WRITE, `${TASKS_COLLECTION}/${id}`);
    }
  };

  // Update task priority
  const updateTaskPriority = async (id: string, priority: "low" | "medium" | "high") => {
    try {
      const taskRef = doc(db, TASKS_COLLECTION, id);
      await updateDoc(taskRef, { priority });
    } catch (error) {
      console.error("Error updating priority:", error);
      handleFirestoreError(error, OperationType.WRITE, `${TASKS_COLLECTION}/${id}`);
    }
  };

  // General task update
  const updateTask = async (id: string, updates: Partial<Task>) => {
    try {
      const taskRef = doc(db, TASKS_COLLECTION, id);
      await updateDoc(taskRef, updates);
    } catch (error) {
      console.error(`Error updating task ${id}:`, error);
      handleFirestoreError(error, OperationType.WRITE, `${TASKS_COLLECTION}/${id}`);
    }
  };

  // Delete task
  const deleteTask = async (id: string) => {
    try {
      const taskRef = doc(db, TASKS_COLLECTION, id);
      await deleteDoc(taskRef);
    } catch (error) {
      console.error("Error deleting task:", error);
      handleFirestoreError(error, OperationType.DELETE, `${TASKS_COLLECTION}/${id}`);
    }
  };

  // Break a task into actionable subtasks with Gemini
  const breakTask = async (id: string) => {
    const taskToBreak = tasks.find(t => t.id === id);
    if (!taskToBreak) return;

    setBreakingTaskId(id);
    try {
      const response = await fetch("/api/break-task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: taskToBreak })
      });
      if (!response.ok) {
        throw new Error("Failed to break down task via API");
      }
    } catch (error) {
      console.error("Error breaking down task:", error);
    } finally {
      setBreakingTaskId(null);
    }
  };

  // Plan My Day with Gemini and save to Firestore
  const planMyDay = async (date: string) => {
    setPlanning(true);
    try {
      const response = await fetch("/api/plan-my-day", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tasks: tasks.filter(t => !t.completed), date })
      });
      if (response.ok) {
        const plan = await response.json();
        setCurrentPlan(plan);
      }
    } catch (error) {
      console.error("Error generating daily plan:", error);
    } finally {
      setPlanning(false);
    }
  };

  // Retrieve saved daily plan for specific date
  const getPlanForDate = async (date: string): Promise<DailyPlan | null> => {
    try {
      const response = await fetch(`/api/plan-my-day/${date}`);
      if (response.ok) {
        const plan = await response.json();
        return plan;
      }
    } catch (error) {
      console.error("Error getting plan for date:", error);
    }
    return null;
  };

  // Fetch current day's plan on startup if it exists
  useEffect(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    getPlanForDate(todayStr).then((plan) => {
      if (plan) {
        setCurrentPlan(plan);
      }
    });
  }, []);

  return (
    <TaskContext.Provider
      value={{
        tasks,
        loading,
        createTask,
        toggleTaskCompletion,
        updateTaskPriority,
        updateTask,
        deleteTask,
        breakTask,
        planMyDay,
        getPlanForDate,
        currentPlan,
        suggestedNext,
        fetchSuggestion,
        suggesting,
        breakingTaskId,
        planning
      }}
    >
      {children}
    </TaskContext.Provider>
  );
};

export const useTasks = () => {
  const context = useContext(TaskContext);
  if (!context) {
    throw new Error("useTasks must be used within a TaskProvider");
  }
  return context;
};
