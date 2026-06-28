import React, { useState, useRef, useEffect } from "react";
import { useTasks } from "../context/TaskContext";
import { ChatMessage } from "../types";
import { 
  Send, Sparkles, User, Bot, HelpCircle, ArrowRight, Zap, 
  Terminal, ShieldCheck, CheckSquare, Loader2 
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export const ChatPanel: React.FC = () => {
  const { tasks } = useTasks();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "initial",
      role: "model",
      content: "Hello! I'm your ActNow AI productivity companion. 🧠⚡\n\nI can do much more than just send reminders. Ask me:\n- *'What should I do now?'* to identify your next critical action step.\n- *'Create a high priority task to review slides by tonight.'* to add tasks directly.\n- *'Break down my most complex task.'* to decompose it into small actionable milestones.\n\nHow can I help you conquer your schedule today?",
      timestamp: new Date().toISOString()
    }
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending, activeTool]);

  const handleSendMessage = async (userContent: string) => {
    if (!userContent.trim() || sending) return;

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: "user",
      content: userContent,
      timestamp: new Date().toISOString()
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      // Prepare message history to send to server
      const chatHistory = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content
      }));

      // Start the server call
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: chatHistory,
          currentTime: new Date().toISOString()
        })
      });

      if (!response.ok) {
        throw new Error("Chat network error");
      }

      const data = await response.json();

      // If tools were executed, we can construct a list of logs to display
      let finalContent = data.content;
      if (data.executedTools && data.executedTools.length > 0) {
        // We can append tool actions to show they ran successfully!
        const toolSummaries = data.executedTools.map((t: any) => {
          if (t.name === "create_task") return `⚙️ Created task "${t.args.title}" successfully.`;
          if (t.name === "break_into_subtasks") return `⚙️ Decomposed task into discrete steps successfully.`;
          if (t.name === "update_priority") return `⚙️ Updated task priority to ${t.args.priority}.`;
          if (t.name === "generate_daily_plan") return `⚙️ Formulated and saved daily schedule successfully.`;
          return `⚙️ Ran system utility: ${t.name}`;
        }).join("\n");

        finalContent = `*[Agent Tools Executed]*\n${toolSummaries}\n\n${finalContent}`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `model_${Date.now()}`,
          role: "model",
          content: finalContent,
          timestamp: new Date().toISOString()
        }
      ]);
    } catch (error) {
      console.error("Error sending chat:", error);
      setMessages((prev) => [
        ...prev,
        {
          id: `error_${Date.now()}`,
          role: "model",
          content: "Sorry, I ran into an error connecting with the task agent. Please verify that your GEMINI_API_KEY is configured properly and try again.",
          timestamp: new Date().toISOString()
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleQuickPrompt = (prompt: string) => {
    handleSendMessage(prompt);
  };

  return (
    <div className="flex flex-col h-[600px] glass-panel border-white/5 overflow-hidden" id="chat-panel-container">
      {/* Header bar */}
      <div className="bg-[#191b22]/60 border-b border-white/5 p-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-sky-500/10 text-sky-400 rounded-xl border border-sky-500/20">
            <Zap className="h-4 w-4 fill-sky-400 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white font-display">ActNow AI Companion</h3>
            <span className="text-[10px] text-sky-400 font-mono flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Proactive Agent Online
            </span>
          </div>
        </div>

        <div className="text-[10px] font-mono text-slate-500 bg-black/40 px-2 py-1 rounded border border-white/5">
          Tools Enabled: 5
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m) => {
          const isModel = m.role === "model";
          return (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex items-start gap-3 ${isModel ? "" : "flex-row-reverse"}`}
            >
              {/* Avatar */}
              <div className={`p-2 rounded-xl flex-shrink-0 ${
                isModel 
                  ? "bg-sky-500/10 text-sky-400 border border-sky-500/20" 
                  : "bg-white/10 text-slate-300"
              }`}>
                {isModel ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
              </div>

              {/* Message box */}
              <div className={`max-w-[80%] p-3.5 text-sm leading-relaxed ${
                isModel 
                  ? "agent-bubble text-sky-100" 
                  : "bg-white/5 border border-white/10 rounded-xl rounded-tr-none text-slate-200"
              }`}>
                <div className="whitespace-pre-wrap space-y-2">
                  {m.content.split("\n\n").map((paragraph, pi) => {
                    // Check if it's a tool-logging section
                    if (paragraph.startsWith("*[Agent Tools Executed]*")) {
                      return (
                        <div key={pi} className="bg-black/40 border border-white/5 rounded-xl p-2.5 space-y-1 font-mono text-[11px] text-slate-400 mb-2">
                          <p className="font-bold text-[10px] text-sky-400 uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                            <Terminal className="h-3 w-3" /> Autonomous Agent Execution
                          </p>
                          {paragraph.replace("*[Agent Tools Executed]*\n", "").split("\n").map((line, li) => (
                            <p key={li} className="flex items-center gap-1.5">
                              <ShieldCheck className="h-3 w-3 text-sky-400 flex-shrink-0" />
                              {line.replace("⚙️ ", "")}
                            </p>
                          ))}
                        </div>
                      );
                    }

                    // Format bullets/lists simply
                    if (paragraph.startsWith("-") || paragraph.startsWith("*")) {
                      return (
                        <ul key={pi} className="list-disc pl-5 space-y-1">
                          {paragraph.split("\n").map((item, ii) => (
                            <li key={ii}>{item.replace(/^-\s*|^\*\s*/, "")}</li>
                          ))}
                        </ul>
                      );
                    }

                    return <p key={pi}>{paragraph}</p>;
                  })}
                </div>
                <span className={`text-[9px] block mt-1.5 text-right ${isModel ? "text-sky-300/60" : "text-slate-500"}`}>
                  {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </motion.div>
          );
        })}

        {/* Streaming/loading indicator */}
        {sending && (
          <div className="flex items-start gap-3">
            <div className="p-2 bg-sky-500/10 text-sky-400 rounded-xl border border-sky-500/20">
              <Bot className="h-4 w-4" />
            </div>
            <div className="agent-bubble px-4 py-3 text-sm text-sky-200 flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
              Thinking & orchestrating tools...
            </div>
          </div>
        )}

        <div ref={scrollRef} />
      </div>

      {/* Quick Prompts options */}
      <div className="px-4 py-2 border-t border-white/5 bg-black/20 flex flex-wrap gap-1.5">
        <button
          onClick={() => handleQuickPrompt("What should I do now?")}
          className="text-[10px] font-semibold text-sky-400 hover:text-white bg-sky-500/5 hover:bg-sky-500/20 border border-sky-500/15 rounded-full px-2.5 py-1 transition"
        >
          🔍 What should I do now?
        </button>
        <button
          onClick={() => handleQuickPrompt("Break down my highest priority task")}
          className="text-[10px] font-semibold text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-full px-2.5 py-1 transition"
        >
          ⚡ Break down high priority task
        </button>
        <button
          onClick={() => handleQuickPrompt("List my tasks")}
          className="text-[10px] font-semibold text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-full px-2.5 py-1 transition"
        >
          📋 List all tasks
        </button>
      </div>

      {/* Message input bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage(input);
        }}
        className="p-3 bg-[#191b22]/40 border-t border-white/5 flex gap-2"
      >
        <input
          type="text"
          placeholder="Ask me to schedule, prioritize, or plan..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
          className="flex-1 bg-black/40 border border-white/10 focus:border-sky-500/50 rounded-xl px-4 py-2 text-xs text-white placeholder-slate-600 outline-none transition"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          className="p-2.5 bg-sky-600 hover:bg-sky-500 text-white disabled:bg-slate-800 disabled:text-slate-600 rounded-xl transition"
          id="send-chat-message-btn"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
