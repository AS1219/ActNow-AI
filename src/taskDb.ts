import { db } from "./firebase";
import { 
  collection, 
  getDocs, 
  addDoc, 
  updateDoc, 
  doc, 
  getDoc,
  query, 
  orderBy,
  deleteDoc,
  setDoc
} from "firebase/firestore";
import { Task, Subtask, DailyPlan } from "./types";

const TASKS_COLLECTION = "tasks";
const PLANS_COLLECTION = "daily_plans";

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function getTasksFromDb(): Promise<Task[]> {
  try {
    const q = query(collection(db, TASKS_COLLECTION), orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    const tasks: Task[] = [];
    snapshot.forEach((docSnap) => {
      tasks.push({
        id: docSnap.id,
        ...docSnap.data()
      } as Task);
    });
    return tasks;
  } catch (error) {
    console.error("Error fetching tasks from DB:", error);
    handleFirestoreError(error, OperationType.GET, TASKS_COLLECTION);
  }
}

export async function createTaskInDb(task: Omit<Task, "id" | "createdAt"> & { createdAt?: string }): Promise<Task> {
  const now = new Date().toISOString();
  const taskData = {
    ...task,
    completed: task.completed ?? false,
    subtasks: task.subtasks ?? [],
    createdAt: task.createdAt ?? now
  };
  try {
    const docRef = await addDoc(collection(db, TASKS_COLLECTION), taskData);
    return {
      id: docRef.id,
      ...taskData
    } as Task;
  } catch (error) {
    console.error("Error creating task in DB:", error);
    handleFirestoreError(error, OperationType.WRITE, TASKS_COLLECTION);
  }
}

export async function updateTaskPriorityInDb(taskId: string, priority: "low" | "medium" | "high"): Promise<void> {
  const taskRef = doc(db, TASKS_COLLECTION, taskId);
  try {
    await updateDoc(taskRef, { priority });
  } catch (error) {
    console.error(`Error updating priority for task ${taskId}:`, error);
    handleFirestoreError(error, OperationType.WRITE, `${TASKS_COLLECTION}/${taskId}`);
  }
}

export async function updateTaskInDb(taskId: string, updates: Partial<Task>): Promise<void> {
  const taskRef = doc(db, TASKS_COLLECTION, taskId);
  try {
    await updateDoc(taskRef, updates);
  } catch (error) {
    console.error(`Error updating task ${taskId}:`, error);
    handleFirestoreError(error, OperationType.WRITE, `${TASKS_COLLECTION}/${taskId}`);
  }
}

export async function deleteTaskFromDb(taskId: string): Promise<void> {
  const taskRef = doc(db, TASKS_COLLECTION, taskId);
  try {
    await deleteDoc(taskRef);
  } catch (error) {
    console.error(`Error deleting task ${taskId}:`, error);
    handleFirestoreError(error, OperationType.DELETE, `${TASKS_COLLECTION}/${taskId}`);
  }
}

export async function saveDailyPlanInDb(plan: DailyPlan): Promise<DailyPlan> {
  const dateStr = plan.date || new Date().toISOString().split("T")[0];
  const planData = {
    date: dateStr,
    schedule: plan.schedule || [],
    prioritizedTaskIds: plan.prioritizedTaskIds || [],
    notes: plan.notes || "",
    createdAt: new Date().toISOString()
  };
  const docRef = doc(db, PLANS_COLLECTION, dateStr);
  try {
    await setDoc(docRef, planData);
    return {
      id: dateStr,
      ...planData
    };
  } catch (error) {
    console.error("Error saving daily plan in DB:", error);
    handleFirestoreError(error, OperationType.WRITE, `${PLANS_COLLECTION}/${dateStr}`);
  }
}

export async function getDailyPlanFromDb(dateStr: string): Promise<DailyPlan | null> {
  const docRef = doc(db, PLANS_COLLECTION, dateStr);
  try {
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return {
        id: docSnap.id,
        ...docSnap.data()
      } as DailyPlan;
    }
    return null;
  } catch (error) {
    console.error(`Error getting daily plan for ${dateStr}:`, error);
    handleFirestoreError(error, OperationType.GET, `${PLANS_COLLECTION}/${dateStr}`);
  }
}
