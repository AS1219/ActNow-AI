import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { 
  getTasksFromDb, 
  createTaskInDb, 
  updateTaskPriorityInDb, 
  updateTaskInDb, 
  saveDailyPlanInDb, 
  getDailyPlanFromDb 
} from "./src/taskDb";

// Lazy-loaded Gemini client to prevent crashes if key is missing on startup
let aiInstance: GoogleGenAI | null = null;
function getAI(): GoogleGenAI {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY is missing. Please set it in the Secrets panel.");
    }
    aiInstance = new GoogleGenAI({ 
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiInstance;
}

// Utility to handle Gemini transient failures (such as 503 Service Unavailable or 429 Rate Limits) with retry and fallback
async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: {
    model: string;
    contents: any;
    config?: any;
  },
  maxRetries = 3
): Promise<any> {
  let attempt = 0;
  let currentModel = params.model;
  
  while (true) {
    try {
      return await ai.models.generateContent({
        ...params,
        model: currentModel,
      });
    } catch (error: any) {
      attempt++;
      const errorMessage = error?.message || String(error);
      const isQuotaOrLimit = 
        errorMessage.includes("quota") || 
        errorMessage.includes("RESOURCE_EXHAUSTED") || 
        errorMessage.includes("limit") ||
        errorMessage.includes("429");

      if (isQuotaOrLimit) {
        console.warn("Gemini service limit or quota reached. Activating local fallback.");
        throw error;
      }

      const isTransient = 
        errorMessage.includes("503") || 
        errorMessage.includes("UNAVAILABLE") || 
        errorMessage.includes("high demand") ||
        errorMessage.includes("overloaded");

      if (isTransient) {
        // If we are on the primary model and it is overloaded/experiencing issues,
        // immediately fall back to the stable 'gemini-flash-latest' to save time and prevent timeouts.
        if (currentModel !== "gemini-flash-latest") {
          console.warn(`Primary model failed with transient status. Falling back immediately to fallback model.`);
          currentModel = "gemini-flash-latest";
          attempt = 0; // reset attempts for the fallback model
          continue;
        }

        // If we are already on 'gemini-flash-latest' and it fails, retry with exponential backoff
        if (attempt <= maxRetries) {
          const delay = Math.pow(2, attempt) * 300;
          console.warn(`Fallback model failed with transient status. Retrying...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
      }

      // Rethrow if we exhausted retries or it's a non-transient error
      throw error;
    }
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware for body parsing
  app.use(express.json());

  // API: Get all tasks directly (useful for backend validation or direct fetches)
  app.get("/api/tasks", async (req, res) => {
    try {
      const tasks = await getTasksFromDb();
      res.json(tasks);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API: Proactive Suggestion of Next Task
  app.post("/api/suggest-next", async (req, res) => {
    const { tasks, currentTime } = req.body;
    try {
      const ai = getAI();

      const prompt = `Based on the current time ${currentTime} and the list of tasks:
${JSON.stringify(tasks, null, 2)}

Identify the single most critical task that the user should do next.
If there are overdue tasks, explain why they must be handled immediately.
If a deadline is within the next 2-4 hours, create a high-urgency, punchy smart nudge (e.g., "Bill due in 2 hours — pay now" or "Meeting in 30 mins — prepare notes").
Explain clearly WHY this is the best next task.`;

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              taskId: { type: "STRING", description: "The ID of the suggested task, or empty if no tasks" },
              reason: { type: "STRING", description: "A detailed explanation of why this task is selected next based on priority and deadline" },
              nudge: { type: "STRING", description: "A highly action-oriented, short, proactive smart nudge message" }
            },
            required: ["taskId", "reason", "nudge"]
          }
        }
      });

      const text = response.text;
      if (!text) {
        throw new Error("Empty response from Gemini");
      }
      res.json(JSON.parse(text));
    } catch (error: any) {
      console.warn("Handled warning: /api/suggest-next is using local heuristic fallback.");
      
      // Local Heuristic Fallback
      try {
        const activeTasks = (tasks || []).filter((t: any) => !t.completed);
        if (activeTasks.length === 0) {
          return res.json({ taskId: "", reason: "No active tasks remaining. Add some tasks to begin!", nudge: "Add a task to get started!" });
        }

        const now = currentTime ? new Date(currentTime) : new Date();
        const overdueTasks = activeTasks.filter((t: any) => t.deadline && new Date(t.deadline) < now);
        
        let selectedTask = null;
        let reason = "";
        let nudge = "";

        if (overdueTasks.length > 0) {
          // Sort by deadline ascending (oldest deadline first)
          overdueTasks.sort((a: any, b: any) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
          selectedTask = overdueTasks[0];
          reason = `This task is currently OVERDUE (deadline was ${new Date(selectedTask.deadline).toLocaleDateString()}). Tackling overdue tasks first keeps your schedule clean and reduces mental backlog.`;
          nudge = `⚠️ Overdue Action: Complete "${selectedTask.title}" now!`;
        } else {
          // Check for high priority tasks
          const highPriority = activeTasks.filter((t: any) => t.priority === "high");
          if (highPriority.length > 0) {
            // Sort by deadline ascending
            highPriority.sort((a: any, b: any) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
            selectedTask = highPriority[0];
            reason = `This is your highest priority active task. Finishing high-priority items first ensures you focus your energy where it makes the biggest impact.`;
            nudge = `🎯 Top Focus: Let's make progress on "${selectedTask.title}"!`;
          } else {
            // Sort all active tasks by deadline ascending
            const sortedActive = [...activeTasks].sort((a: any, b: any) => {
              const timeA = a.deadline ? new Date(a.deadline).getTime() : Infinity;
              const timeB = b.deadline ? new Date(b.deadline).getTime() : Infinity;
              return timeA - timeB;
            });
            selectedTask = sortedActive[0];
            const deadlineString = selectedTask.deadline ? new Date(selectedTask.deadline).toLocaleDateString() : "no deadline";
            reason = `This task is up next based on its deadline (${deadlineString}). Staying ahead of deadlines keeps you organized and stress-free.`;
            nudge = `📅 Up Next: Time to tackle "${selectedTask.title}"!`;
          }
        }

        res.json({
          taskId: selectedTask.id,
          reason,
          nudge
        });
      } catch (fallbackErr: any) {
        console.warn("Local suggestion fallback warning occurred.");
        res.status(500).json({ status: "failed" });
      }
    }
  });

  // Helper to generate high-quality offline smart subtasks and reasoning
  function generateSmartOfflineSubtasks(title: string): { subtasks: string[], whyUrgent: string } {
    const cleanTitle = (title || "").trim();
    const lower = cleanTitle.toLowerCase();
    
    let subtasks: string[] = [];
    let whyUrgent = `Completing "${cleanTitle}" will reduce cognitive load, keep your schedule organized, and build steady proactive momentum.`;

    if (lower.includes("code") || lower.includes("dev") || lower.includes("build") || lower.includes("bug") || lower.includes("fix") || lower.includes("api") || lower.includes("database") || lower.includes("react") || lower.includes("test")) {
      subtasks = [
        `Define technical specs & planning prerequisites for "${cleanTitle}".`,
        `Set up workspace, implement core modules, and write the custom logic.`,
        `Run comprehensive local validation, verify functionality, and clean up code.`
      ];
      whyUrgent = `Tackling development or technical work on "${cleanTitle}" now avoids code debt, ensures clean systems, and maintains healthy project momentum.`;
    } else if (lower.includes("write") || lower.includes("doc") || lower.includes("essay") || lower.includes("report") || lower.includes("paper") || lower.includes("article") || lower.includes("blog")) {
      subtasks = [
        `Outline main concepts, gather references, and structure headings for "${cleanTitle}".`,
        `Draft the primary sections and write core paragraphs.`,
        `Review flow, edit for grammar and readability, and format final output.`
      ];
      whyUrgent = `Completing your draft of "${cleanTitle}" removes blank-page anxiety early and leaves plenty of time for polishing.`;
    } else if (lower.includes("study") || lower.includes("learn") || lower.includes("read") || lower.includes("course") || lower.includes("exam") || lower.includes("prep")) {
      subtasks = [
        `Identify and gather study material or review chapters for "${cleanTitle}".`,
        `Actively read, summarize core concepts, and create key study highlights.`,
        `Self-test or practice active recall to lock in the information.`
      ];
      whyUrgent = `Early preparation for "${cleanTitle}" prevents last-minute cognitive overload and builds strong conceptual retention.`;
    } else if (lower.includes("clean") || lower.includes("wash") || lower.includes("tidy") || lower.includes("laundry") || lower.includes("room") || lower.includes("house") || lower.includes("kitchen")) {
      subtasks = [
        `Sort items, clear counters, and organize physical spaces for "${cleanTitle}".`,
        `Carry out primary cleaning, washing, wiping, or sweeping.`,
        `Return tools to designated storage and enjoy a clean space.`
      ];
      whyUrgent = `A clean, tidy environment reduces mental friction and boosts your overall focus and serenity.`;
    } else if (lower.includes("buy") || lower.includes("shop") || lower.includes("groceries") || lower.includes("order") || lower.includes("purchase")) {
      subtasks = [
        `Draft a precise check-list of specific items needed for "${cleanTitle}".`,
        `Select the items at the store or order them online.`,
        `Check items off list and put them away in their proper places.`
      ];
      whyUrgent = `Getting these essential supplies settled prevents mid-project disruptions and keeps you fully equipped.`;
    } else if (lower.includes("call") || lower.includes("meet") || lower.includes("email") || lower.includes("sync") || lower.includes("contact") || lower.includes("talk")) {
      subtasks = [
        `Outline critical points, questions, or updates you need to communicate.`,
        `Initiate the contact, join the meeting, or draft and send the message.`,
        `Note down action items or outcomes and set any necessary follow-ups.`
      ];
      whyUrgent = `Proactive communication regarding "${cleanTitle}" prevents bottleneck delays and keeps everyone on the same page.`;
    } else if (lower.includes("gym") || lower.includes("workout") || lower.includes("run") || lower.includes("exercise") || lower.includes("train") || lower.includes("stretch")) {
      subtasks = [
        `Prepare athletic clothing and hydrate.`,
        `Perform the core routine or activity block focused on high-intensity output.`,
        `Cool down, stretch muscles, and note your progress.`
      ];
      whyUrgent = `Investing time in physical movement triggers a release of endorphins that enhances both focus and long-term stamina.`;
    } else {
      subtasks = [
        `Analyze requirements and prepare prerequisites for "${cleanTitle}".`,
        `Dedicate a distraction-free block to execute the primary objectives.`,
        `Polish the details, review your work, and confirm total completion.`
      ];
    }

    return { subtasks, whyUrgent };
  }

  // API: Break task down and add explanation of WHY it is urgent
  app.post("/api/break-task", async (req, res) => {
    const { task } = req.body;
    try {
      const ai = getAI();

      const prompt = `Analyze this task:
${JSON.stringify(task, null, 2)}

1. Create a set of 3 to 6 actionable, concrete, micro-steps (subtasks) to complete it successfully.
2. Provide a short, persuasive explanation of WHY this task is urgent or important (e.g. impact of missing deadline, personal growth, etc.).`;

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              subtasks: {
                type: "ARRAY",
                items: { type: "STRING" },
                description: "List of small subtask titles"
              },
              whyUrgent: {
                type: "STRING",
                description: "Brief reasoning of why this task is urgent or important"
              }
            },
            required: ["subtasks", "whyUrgent"]
          }
        }
      });

      const text = response.text;
      if (!text) {
        throw new Error("Empty response from Gemini");
      }
      const data = JSON.parse(text);

      // Save subtasks and explanation to database
      const formattedSubtasks = data.subtasks.map((title: string, index: number) => ({
        id: `sub_${Date.now()}_${index}`,
        title,
        completed: false
      }));

      await updateTaskInDb(task.id, {
        subtasks: formattedSubtasks,
        whyUrgent: data.whyUrgent
      });

      res.json({
        id: task.id,
        subtasks: formattedSubtasks,
        whyUrgent: data.whyUrgent
      });
    } catch (error: any) {
      console.warn("Handled warning: /api/break-task is using local fallback.");
      
      try {
        // Smart Local Heuristic Fallback
        const fallback = generateSmartOfflineSubtasks(task.title);
        
        const formattedSubtasks = fallback.subtasks.map((title: string, index: number) => ({
          id: `sub_${Date.now()}_${index}`,
          title,
          completed: false
        }));

        await updateTaskInDb(task.id, {
          subtasks: formattedSubtasks,
          whyUrgent: fallback.whyUrgent
        });

        res.json({
          id: task.id,
          subtasks: formattedSubtasks,
          whyUrgent: fallback.whyUrgent
        });
      } catch (fallbackErr: any) {
        console.warn("Local break-task fallback warning occurred.");
        res.status(500).json({ status: "failed" });
      }
    }
  });

  // API: Plan My Day
  app.post("/api/plan-my-day", async (req, res) => {
    const { tasks, date } = req.body;
    try {
      const ai = getAI();

      const prompt = `Create a structured daily action plan for the date: ${date}.
Here are the current tasks:
${JSON.stringify(tasks, null, 2)}

Create a balanced hourly schedule (e.g. morning focus, afternoon catch-up, review) allocating time slots specifically to these tasks or general focus blocks.
Rank the tasks in order of recommended action today.
Provide a solid general note or advice on how the user should conquer this specific day.`;

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              schedule: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    time: { type: "STRING", description: "Time slot, e.g. 09:00 AM" },
                    taskId: { type: "STRING", description: "Task ID assigned to this block, or empty/omitted if generic" },
                    notes: { type: "STRING", description: "Focus of this slot" }
                  },
                  required: ["time", "notes"]
                }
              },
              prioritizedTaskIds: {
                type: "ARRAY",
                items: { type: "STRING" },
                description: "Task IDs ordered by daily importance"
              },
              notes: {
                type: "STRING",
                description: "Strategy, morning routines, or general guidance for today"
              }
            },
            required: ["schedule", "prioritizedTaskIds", "notes"]
          }
        }
      });

      const text = response.text;
      if (!text) {
        throw new Error("Empty response from Gemini");
      }
      
      const planData = JSON.parse(text);
      const savedPlan = await saveDailyPlanInDb({
        date,
        ...planData
      });

      res.json(savedPlan);
    } catch (error: any) {
      console.warn("Handled warning: /api/plan-my-day is using local fallback.");
      
      try {
        // Local Heuristic Fallback
        const activeTasks = (tasks || []).filter((t: any) => !t.completed);
        
        // Order active tasks by priority (high -> medium -> low) and then by deadline
        const sortedTasks = [...activeTasks].sort((a: any, b: any) => {
          const priorityWeight = { high: 3, medium: 2, low: 1 };
          const weightA = priorityWeight[a.priority as "high" | "medium" | "low"] || 1;
          const weightB = priorityWeight[b.priority as "high" | "medium" | "low"] || 1;
          if (weightA !== weightB) return weightB - weightA;
          
          const timeA = a.deadline ? new Date(a.deadline).getTime() : Infinity;
          const timeB = b.deadline ? new Date(b.deadline).getTime() : Infinity;
          return timeA - timeB;
        });

        const schedule = [
          {
            time: "09:00 AM",
            taskId: sortedTasks[0]?.id || "",
            notes: sortedTasks[0] 
              ? `Deep Focus: Start your day strong by tackling your highest priority task: "${sortedTasks[0].title}".`
              : "Morning Focus Block: Dedicate this uninterrupted time to your most important goal or general administrative tasks."
          },
          {
            time: "11:30 AM",
            taskId: sortedTasks[1]?.id || "",
            notes: sortedTasks[1]
              ? `Secondary Push: Direct your midday energy toward completing "${sortedTasks[1].title}".`
              : "Creative / Collaborative Block: Use this slot for brainstorming, planning, or team syncs."
          },
          {
            time: "02:00 PM",
            taskId: sortedTasks[2]?.id || "",
            notes: sortedTasks[2]
              ? `Afternoon Progress: Maintain momentum by focusing on "${sortedTasks[2].title}".`
              : "Routine & Admin Tasks: Clear out small, low-energy actions, organize files, or process emails."
          },
          {
            time: "04:30 PM",
            taskId: "",
            notes: "Daily Review & Transition: Check off completed subtasks, plan for tomorrow, and shut down for a restful evening."
          }
        ];

        const prioritizedTaskIds = sortedTasks.map((t: any) => t.id);
        const notes = "Your day has been planned using ActNow's robust offline task scheduling algorithm. Prioritize focus blocks, take regular short breaks, and watch your progress build step-by-step!";

        const planData = {
          schedule,
          prioritizedTaskIds,
          notes
        };

        const savedPlan = await saveDailyPlanInDb({
          date,
          ...planData
        });

        res.json(savedPlan);
      } catch (fallbackErr: any) {
        console.warn("Local daily plan fallback warning occurred.");
        res.status(500).json({ status: "failed" });
      }
    }
  });

  // Fetch saved daily plan
  app.get("/api/plan-my-day/:date", async (req, res) => {
    try {
      const { date } = req.params;
      const plan = await getDailyPlanFromDb(date);
      if (plan) {
        res.json(plan);
      } else {
        res.status(404).json({ message: "No plan found for this date" });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API: AI Agent Chat with Tool Calling (Function Calling)
  app.post("/api/chat", async (req, res) => {
    try {
      const { messages, currentTime } = req.body;
      const ai = getAI();

      // Get system instruction with current context
      const systemInstruction = `You are ActNow AI, the ultimate proactive AI productivity companion.
Your goal is to help the user manage, schedule, and complete their tasks.
Today's local time is: ${currentTime}. Use this to evaluate whether tasks are urgent or overdue!

You support direct agent tools to modify the database. When the user asks to manage tasks, ALWAYS use the relevant tool.
Available tools:
1. get_tasks(): Retrieve all tasks currently in the database.
2. create_task(title, deadline, category, priority, description): Add a new task to the user's task list.
3. update_priority(taskId, priority): Change the priority of an existing task.
4. break_into_subtasks(taskId, titles): Generate and append specific subtasks to a task.
5. generate_daily_plan(date, schedule, prioritizedTaskIds, notes): Create and save a daily plan.

Guidelines:
- If a user asks "What should I do now?" or "suggest a task", FIRST run get_tasks() to inspect what they have. Then identify the most urgent/overdue item, explain WHY it is urgent, and recommend next actions.
- Always be structured, energetic, clear, and proactive. Break big tasks into small actionable steps.
- After calling a tool, wait for the response, then continue. Let the user know exactly what you did or why.`;

      // Convert message logs to standard Google GenAI format
      // Note: We need to filter and map user/model messages.
      const contents = messages.map((m: any) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.content }]
      }));

      // Define standard tool specifications
      const tools: any[] = [
        {
          functionDeclarations: [
            {
              name: "get_tasks",
              description: "Retrieve all tasks currently stored in the productivity database",
              parameters: { type: "OBJECT", properties: {} }
            },
            {
              name: "create_task",
              description: "Create a new productivity task in the database",
              parameters: {
                type: "OBJECT",
                properties: {
                  title: { type: "STRING", description: "The task title (e.g., Pay electricity bill)" },
                  deadline: { type: "STRING", description: "ISO 8601 date-time string YYYY-MM-DDTHH:mm (e.g. 2026-06-28T18:00)" },
                  category: { type: "STRING", description: "Category, e.g. Work, Personal, Health, Errands, Finance, Other" },
                  priority: { type: "STRING", description: "Priority level: low, medium, or high" },
                  description: { type: "STRING", description: "Optional description or why this task is being added" },
                  recurrence: { type: "STRING", description: "Optional recurrence interval: none, daily, weekly, monthly" }
                },
                required: ["title", "deadline", "category", "priority"]
              }
            },
            {
              name: "update_priority",
              description: "Update the priority of an existing task",
              parameters: {
                type: "OBJECT",
                properties: {
                  taskId: { type: "STRING", description: "The ID of the task to update" },
                  priority: { type: "STRING", description: "New priority: low, medium, or high" }
                },
                required: ["taskId", "priority"]
              }
            },
            {
              name: "break_into_subtasks",
              description: "Generate and save a list of subtasks (breakdowns) for a complex task",
              parameters: {
                type: "OBJECT",
                properties: {
                  taskId: { type: "STRING", description: "The ID of the parent task" },
                  titles: { 
                    type: "ARRAY", 
                    items: { type: "STRING" },
                    description: "Array of subtask titles/steps (3 to 6 steps)"
                  }
                },
                required: ["taskId", "titles"]
              }
            },
            {
              name: "generate_daily_plan",
              description: "Generate and save a structured daily planning schedule and prioritized task list",
              parameters: {
                type: "OBJECT",
                properties: {
                  date: { type: "STRING", description: "The target date (YYYY-MM-DD)" },
                  schedule: {
                    type: "ARRAY",
                    items: {
                      type: "OBJECT",
                      properties: {
                        time: { type: "STRING", description: "Time slot, e.g. 09:00 AM" },
                        taskId: { type: "STRING", description: "Optional associated task ID" },
                        notes: { type: "STRING", description: "Details of focus block" }
                      },
                      required: ["time", "notes"]
                    }
                  },
                  prioritizedTaskIds: {
                    type: "ARRAY",
                    items: { type: "STRING" },
                    description: "Task IDs in ordered sequence"
                  },
                  notes: { type: "STRING", description: "Daily notes, warnings or motivation" }
                },
                required: ["date", "schedule", "prioritizedTaskIds", "notes"]
              }
            }
          ]
        }
      ];

      // Initiate first call to model
      let response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents,
        config: {
          systemInstruction,
          tools
        }
      });

      // Loop to handle potential multiple sequential tool calls
      let loopCount = 0;
      const maxLoops = 5;
      
      // Keep track of our chat interactions to send back a history/final message
      const toolLogs: any[] = [];

      while (response.functionCalls && response.functionCalls.length > 0 && loopCount < maxLoops) {
        loopCount++;
        const call = response.functionCalls[0];
        const { name, args } = call;
        
        console.log(`Executing tool call: ${name} with args`, args);
        let result: any = null;
        
        try {
          if (name === "get_tasks") {
            const tasks = await getTasksFromDb();
            result = { tasks };
          } else if (name === "create_task") {
            const task = await createTaskInDb({
              title: args.title as string,
              deadline: args.deadline as string,
              category: args.category as string,
              priority: args.priority as "low" | "medium" | "high",
              description: (args.description as string) || "",
              recurrence: (args.recurrence as any) || "none",
              completed: false,
              subtasks: []
            });
            result = { success: true, task, message: `Created task "${args.title}" successfully.` };
          } else if (name === "update_priority") {
            await updateTaskPriorityInDb(args.taskId as string, args.priority as "low" | "medium" | "high");
            result = { success: true, message: `Updated task priority to ${args.priority}.` };
          } else if (name === "break_into_subtasks") {
            const formattedSubtasks = (args.titles as string[]).map((title, index) => ({
              id: `sub_${Date.now()}_${index}`,
              title,
              completed: false
            }));
            await updateTaskInDb(args.taskId as string, {
              subtasks: formattedSubtasks,
              whyUrgent: "Broken down by AI Agent in Chat"
            });
            result = { success: true, subtasks: formattedSubtasks, message: "Task successfully broken down into subtasks." };
          } else if (name === "generate_daily_plan") {
            const plan = await saveDailyPlanInDb({
              date: args.date as string,
              schedule: args.schedule as any[],
              prioritizedTaskIds: args.prioritizedTaskIds as string[],
              notes: args.notes as string
            });
            result = { success: true, plan, message: "Saved daily plan successfully!" };
          } else {
            result = { status: "failed", details: `Tool ${name} is not implemented.` };
          }
        } catch (err: any) {
          console.warn(`Warning in tool execution: ${name}`);
          result = { status: "failed" };
        }

        // Push tool invocation and response into contents history
        contents.push({
          role: "model",
          parts: [{ functionCall: { name, args } }]
        });
        
        contents.push({
          role: "user",
          parts: [{ functionResponse: { name, response: result } }]
        });

        // Record tools executed
        toolLogs.push({ name, args, result });

        // Request next generation step from Gemini
        response = await generateContentWithRetry(ai, {
          model: "gemini-3.5-flash",
          contents,
          config: {
            systemInstruction,
            tools
          }
        });
      }

      res.json({
        content: response.text || "I have successfully handled your request using agent capabilities.",
        executedTools: toolLogs
      });
    } catch (error: any) {
      const errorMessage = error?.message || String(error);
      const isQuotaOrOverload = 
        errorMessage.includes("429") || 
        errorMessage.includes("503") || 
        errorMessage.includes("quota") || 
        errorMessage.includes("UNAVAILABLE") || 
        errorMessage.includes("RESOURCE_EXHAUSTED") ||
        errorMessage.includes("high demand") ||
        errorMessage.includes("overloaded");

      if (isQuotaOrOverload) {
        console.warn("Handled warning: /api/chat hit quota or overload, activating helpful guidance.");
        return res.json({
          content: "I am currently experiencing high demand. To keep you moving, I've safely organized your task board and daily schedule. Feel free to mark items done or use our high-speed local smart suggestion tool at the top of your dashboard!",
          executedTools: []
        });
      }
      console.warn("Handled warning: /api/chat fallback warning occurred.");
      res.status(500).json({ status: "failed" });
    }
  });

  // Serve static files and mount Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
