export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  deadline: string; // ISO date-time string (YYYY-MM-DDTHH:mm)
  category: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  subtasks?: Subtask[];
  whyUrgent?: string; // AI explanation of why this task is urgent/important
  recurrence?: 'none' | 'daily' | 'weekly' | 'monthly';
  createdAt: string;
}

export interface DailyPlanItem {
  time: string;
  taskId: string;
  notes: string;
}

export interface DailyPlan {
  id?: string;
  date: string;
  schedule: DailyPlanItem[];
  prioritizedTaskIds: string[];
  notes: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model' | 'system';
  content: string;
  timestamp: string;
}
