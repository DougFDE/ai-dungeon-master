"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

import RuneTraceModal from "@/components/RuneTraceModal";
import type { RuneScoreBreakdown } from "@/lib/runeTrace/scoring";

type ChatEvent = {
  type: string;
  timestamp: string;
  payload: Record<string, unknown>;
};

type DmSettings = {
  tone: "grim" | "humorous" | "cinematic";
  verbosity: "short" | "medium" | "long";
  strictness: "loose" | "balanced" | "strict";
  settingSeed: string;
};

type ArrowQteEventPayload = {
  event_id: string;
  mini_game_type: "qte_arrows";
  prompt: string;
  sequence: string[];
  timeout_ms: number;
  stakes: string;
  difficulty: string;
};

type RuneTraceEventPayload = {
  event_id: string;
  mini_game_type: "rune_trace";
  spell_id: string;
  spell_name: string;
  rune_id: string;
  prompt: string;
  flash_ms: number;
  time_limit_ms: number;
  difficulty: string;
  canvas_size: number;
  scoring: {
    accuracy_weight: number;
    completion_weight: number;
    speed_weight: number;
  };
  effect_preview?: {
    base_damage?: string;
    critical_fail_backlash?: string;
  };
};

type InteractiveEventPayload = ArrowQteEventPayload | RuneTraceEventPayload;

const defaultSettings: DmSettings = {
  tone: "cinematic",
  verbosity: "medium",
  strictness: "balanced",
  settingSeed: "classic fantasy tavern",
};

function formatRollLine(payload: Record<string, unknown>): string {
  const notation = String(payload.notation ?? "roll");
  const total = String(payload.total ?? "");
  const rollsArray = Array.isArray(payload.rolls) ? payload.rolls : [];
  const rolls = rollsArray.map((r) => String(r)).join(", ");
  const modifier = Number(payload.modifier ?? 0);

  const modifierText =
    Number.isFinite(modifier) && modifier !== 0
      ? modifier > 0
        ? ` (modifier: +${modifier})`
        : ` (modifier: ${modifier})`
      : "";

  const rollsText = rolls ? ` (rolls: ${rolls})` : "";
  return `rolled ${notation} → ${total}${rollsText}${modifierText}`;
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function keyGlyph(key: string) {
  if (key === "ArrowUp") return "↑";
  if (key === "ArrowDown") return "↓";
  if (key === "ArrowLeft") return "←";
  if (key === "ArrowRight") return "→";
  return key;
}

export default function Home() {
  const [messages, setMessages] = useState<ChatEvent[]>([]);
  const [input, setInput] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [isWaitingForDm, setIsWaitingForDm] = useState(false);

  const [sceneImageUrl, setSceneImageUrl] = useState("");
  const [isRenderingScene, setIsRenderingScene] = useState(false);
  const [sceneError, setSceneError] = useState("");
  const [imageProgress, setImageProgress] = useState(0);

  const [isImageModalOpen, setIsImageModalOpen] = useState(false);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [dmSettings, setDmSettings] = useState<DmSettings>(defaultSettings);
  const [draftSettings, setDraftSettings] = useState<DmSettings>(defaultSettings);

  const [activeEvent, setActiveEvent] = useState<InteractiveEventPayload | null>(null);
  const [enteredKeys, setEnteredKeys] = useState<string[]>([]);
  const [eventTimeLeft, setEventTimeLeft] = useState(0);
  const [eventError, setEventError] = useState<string>("");

  const enteredKeysRef = useRef<string[]>([]);
  const eventDeadlineRef = useRef<number | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const socketUrl = useMemo(() => "ws://localhost:8000/ws/session/local-dev", []);
  const apiBase = useMemo(() => "http://localhost:8000", []);

  useEffect(() => {
    const socket = new WebSocket(socketUrl);

    socket.onopen = () => setIsConnected(true);

    socket.onmessage = (event) => {
      const parsed = JSON.parse(event.data) as ChatEvent;
      setMessages((prev) => [...prev, parsed]);

      if (parsed.type === "narration" || parsed.type === "system") {
        setIsWaitingForDm(false);
      }

      if (parsed.type === "interactive_event") {
        const payload = parsed.payload as InteractiveEventPayload;
        setActiveEvent(payload);
        setEnteredKeys([]);
        enteredKeysRef.current = [];
        setEventError("");

        if (payload.mini_game_type === "qte_arrows") {
          setEventTimeLeft(payload.timeout_ms);
          eventDeadlineRef.current = Date.now() + payload.timeout_ms;
        } else {
          setEventTimeLeft(payload.time_limit_ms);
          eventDeadlineRef.current = null;
        }
      }
    };

    socket.onclose = () => {
      setIsConnected(false);
      setIsWaitingForDm(false);
    };

    socket.onerror = () => {
      setIsConnected(false);
      setIsWaitingForDm(false);
    };

    socketRef.current = socket;

    return () => {
      socket.close();
      socketRef.current = null;
      setIsConnected(false);
      setIsWaitingForDm(false);
    };
  }, [socketUrl]);

  useEffect(() => {
    if (!activeEvent || activeEvent.mini_game_type !== "qte_arrows") return;

    const timer = window.setInterval(() => {
      const deadline = eventDeadlineRef.current ?? Date.now();
      const remaining = Math.max(0, deadline - Date.now());
      setEventTimeLeft(remaining);

      if (remaining <= 0) {
        window.clearInterval(timer);
        socketRef.current?.send(
          JSON.stringify({
            type: "interactive_event_result",
            session_id: "local-dev",
            event_id: activeEvent.event_id,
            mini_game_type: activeEvent.mini_game_type,
            success: false,
            score: enteredKeysRef.current.length,
            max_score: activeEvent.sequence.length,
            sequence: activeEvent.sequence,
            entered: enteredKeysRef.current,
          }),
        );
        setActiveEvent(null);
        setEnteredKeys([]);
        enteredKeysRef.current = [];
        setEventError("");
        setEventTimeLeft(0);
        eventDeadlineRef.current = null;
      }
    }, 50);

    return () => window.clearInterval(timer);
  }, [activeEvent]);

  useEffect(() => {
    if (!activeEvent || activeEvent.mini_game_type !== "qte_arrows") return;

    const onKeyDown = (event: KeyboardEvent) => {
      const rawKey = event.key;
      const wasdMap: Record<string, string> = {
        w: "ArrowUp",
        a: "ArrowLeft",
        s: "ArrowDown",
        d: "ArrowRight",
      };
      const key = wasdMap[rawKey.toLowerCase()] ?? rawKey;

      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)) {
        return;
      }

      event.preventDefault();
      const currentEntered = enteredKeysRef.current;
      const expected = activeEvent.sequence[currentEntered.length];

      if (key !== expected) {
        setEventError(`Wrong key: ${keyGlyph(key)}. Sequence reset — try again fast.`);
        setEnteredKeys([]);
        enteredKeysRef.current = [];
        return;
      }

      setEventError("");
      const next = [...currentEntered, key];
      enteredKeysRef.current = next;
      setEnteredKeys(next);

      if (next.length === activeEvent.sequence.length) {
        socketRef.current?.send(
          JSON.stringify({
            type: "interactive_event_result",
            session_id: "local-dev",
            event_id: activeEvent.event_id,
            mini_game_type: activeEvent.mini_game_type,
            success: true,
            score: next.length,
            max_score: activeEvent.sequence.length,
            sequence: activeEvent.sequence,
            entered: next,
          }),
        );
        setActiveEvent(null);
        setEnteredKeys([]);
        enteredKeysRef.current = [];
        setEventError("");
        setEventTimeLeft(0);
        eventDeadlineRef.current = null;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeEvent]);

  const generateScene = async () => {
    setIsRenderingScene(true);
    setImageProgress(5);
    setSceneError("");

    const latestNarration = [...messages].reverse().find((m) => m.type === "narration");
    const narrationText = latestNarration
      ? String(latestNarration.payload.message ?? "")
      : "An adventurer arrives at a fantasy tavern at dusk.";

    const scenePrompt = [
      `Setting seed: ${dmSettings.settingSeed}`,
      `Tone: ${dmSettings.tone}`,
      `Narration context: ${narrationText}`,
      "Digital fantasy concept art, highly detailed, atmospheric lighting.",
    ].join("\n");

    try {
      const startRes = await fetch(`${apiBase}/scene-image-jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scene_prompt: scenePrompt }),
      });

      const startData = await startRes.json();
      if (!startRes.ok || !startData.ok || !startData.job_id) {
        throw new Error(startData?.error || `Failed to start image job (HTTP ${startRes.status})`);
      }

      const jobId = String(startData.job_id);
      for (let i = 0; i < 60; i++) {
        await sleep(2000);
        const pct = Math.min(95, 10 + Math.round(((i + 1) / 60) * 85));
        setImageProgress(pct);

        const pollRes = await fetch(`${apiBase}/scene-image-jobs/${jobId}`);
        const pollData = await pollRes.json();

        if (!pollRes.ok || !pollData.ok) {
          throw new Error(pollData?.error || `Polling failed (HTTP ${pollRes.status})`);
        }

        if (pollData.status === "done") {
          setSceneImageUrl(String(pollData.image_data_url || ""));
          setImageProgress(100);
          setIsRenderingScene(false);
          return;
        }

        if (pollData.status === "error") {
          throw new Error(String(pollData.error || "Image job failed"));
        }
      }

      throw new Error("Image generation still running. Please try again in a moment.");
    } catch (err) {
      setSceneError(err instanceof Error ? err.message : "Scene generation failed");
      setImageProgress(0);
      setIsRenderingScene(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;

    const isCommand = text.startsWith("/");
    setMessages((prev) => [
      ...prev,
      {
        type: "player_message",
        timestamp: new Date().toISOString(),
        payload: { message: text },
      },
    ]);

    if (!isCommand) setIsWaitingForDm(true);

    socketRef.current.send(
      JSON.stringify({
        type: "player_message",
        session_id: "local-dev",
        text,
        dm_settings: dmSettings,
      }),
    );

    setInput("");
  };

  const openSettings = () => {
    setDraftSettings(dmSettings);
    setIsSettingsOpen(true);
  };

  const saveSettings = () => {
    setDmSettings(draftSettings);
    setIsSettingsOpen(false);
  };

  const cancelSettings = () => {
    setDraftSettings(dmSettings);
    setIsSettingsOpen(false);
  };

  const resolveRuneTrace = (result: RuneScoreBreakdown) => {
    if (!activeEvent || activeEvent.mini_game_type !== "rune_trace") return;

    socketRef.current?.send(
      JSON.stringify({
        type: "interactive_event_result",
        session_id: "local-dev",
        event_id: activeEvent.event_id,
        mini_game_type: activeEvent.mini_game_type,
        spell_id: activeEvent.spell_id,
        ...result,
      }),
    );

    setActiveEvent(null);
    setEventError("");
    setEventTimeLeft(0);
  };

  const sendDisabled = !isConnected || isWaitingForDm;
  const qteProgress =
    activeEvent && activeEvent.mini_game_type === "qte_arrows"
      ? (eventTimeLeft / activeEvent.timeout_ms) * 100
      : 0;

  return (
    <main
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        height: "100vh",
        background: "#f7f8fb",
      }}
    >
      <section
        style={{
          borderRight: "1px solid #e4e6ef",
          padding: 18,
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h2 style={{ margin: 0 }}>Scene Panel</h2>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={generateScene}
              disabled={isRenderingScene}
              style={{
                background: isRenderingScene ? "#94a3b8" : "#6f42c1",
                color: "white",
                border: "none",
                borderRadius: 8,
                padding: "8px 12px",
                cursor: isRenderingScene ? "not-allowed" : "pointer",
                fontWeight: 600,
              }}
            >
              {isRenderingScene ? "Rendering scene..." : "Generate Scene"}
            </button>

            <button
              onClick={openSettings}
              style={{
                background: "#1f6feb",
                color: "white",
                border: "none",
                borderRadius: 8,
                padding: "8px 12px",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Customize DM
            </button>
          </div>
        </div>

        {isRenderingScene && (
          <div style={{ marginTop: 10 }}>
            <div
              style={{
                width: "100%",
                height: 10,
                background: "#e5e7eb",
                borderRadius: 999,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${imageProgress}%`,
                  height: "100%",
                  background: "linear-gradient(90deg, #7c3aed, #2563eb)",
                  transition: "width 250ms ease",
                }}
              />
            </div>
            <p style={{ margin: "6px 0 0", color: "#555", fontSize: 12 }}>
              Rendering scene... {imageProgress}%
            </p>
          </div>
        )}

        <p style={{ color: "#555", marginTop: 10 }}>
          DM Profile: <strong>{dmSettings.tone}</strong> • <strong>{dmSettings.verbosity}</strong> • <strong>{dmSettings.strictness}</strong> • seed: <strong>{dmSettings.settingSeed || "none"}</strong>
        </p>

        <div style={{ flex: 1, minHeight: 0, marginTop: 14 }}>
          <div
            style={{
              border: "1px dashed #c4c8d4",
              borderRadius: 12,
              width: "100%",
              height: "100%",
              display: "grid",
              placeItems: "center",
              color: "#6b7280",
              background: "#0f172a",
              overflow: "hidden",
              position: "relative",
            }}
          >
            {sceneImageUrl ? (
              <img
                src={sceneImageUrl}
                alt="Generated scene"
                style={{ width: "100%", height: "100%", objectFit: "contain", background: "#0f172a" }}
              />
            ) : (
              <span>AI-generated scene will render here</span>
            )}

            {sceneImageUrl && (
              <button
                onClick={() => setIsImageModalOpen(true)}
                style={{
                  position: "absolute",
                  right: 10,
                  bottom: 10,
                  border: "none",
                  borderRadius: 8,
                  padding: "8px 10px",
                  background: "rgba(0,0,0,0.65)",
                  color: "white",
                  cursor: "pointer",
                }}
              >
                View Full Size
              </button>
            )}
          </div>
        </div>

        {sceneError && <p style={{ color: "#b00020", marginTop: 10 }}>Scene generation failed: {sceneError}</p>}
      </section>

      <section style={{ display: "flex", flexDirection: "column", padding: 18 }}>
        <h2 style={{ marginBottom: 8 }}>Chat Panel</h2>
        <p style={{ margin: 0, color: isConnected ? "green" : "#666" }}>
          Status: {isConnected ? "Connected" : "Connecting..."}
        </p>

        <div
          style={{
            marginTop: 10,
            flex: 1,
            overflow: "auto",
            border: "1px solid #e4e6ef",
            borderRadius: 10,
            background: "white",
            padding: 12,
          }}
        >
          {messages.length === 0 ? (
            <p style={{ color: "#777" }}>No messages yet.</p>
          ) : (
            messages.map((m, idx) => {
              if (m.type === "player_message") {
                return <p key={idx} style={{ margin: "8px 0", color: "#111827" }}><strong>Player:</strong> {String(m.payload.message ?? "")}</p>;
              }
              if (m.type === "roll_result") {
                return <p key={idx} style={{ margin: "8px 0", color: "#166534" }}><strong>System (Dice):</strong> {formatRollLine(m.payload)}</p>;
              }
              if (m.type === "narration") {
                const spellName = m.payload.spell_name ? `${String(m.payload.spell_name)}: ` : "";
                return <p key={idx} style={{ margin: "8px 0", color: "#1e3a8a" }}><strong>DM:</strong> {spellName}{String(m.payload.message ?? "").replace(/^DM says:\s*/i, "")}</p>;
              }
              if (m.type === "system") {
                return <p key={idx} style={{ margin: "8px 0", color: "#6b7280" }}><strong>System:</strong> {String(m.payload.message ?? "")}</p>;
              }
              return <pre key={idx} style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(m, null, 2)}</pre>;
            })
          )}

          {isWaitingForDm && <p style={{ marginTop: 10, color: "#555", fontStyle: "italic" }}>DM is thinking...</p>}
        </div>

        <form onSubmit={onSubmit} style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <input
            style={{ flex: 1, padding: 10, border: "1px solid #cfd4e2", borderRadius: 8, background: "white" }}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type message, /d20, /cast_fireball, or /test_qte_easy|normal|hard"
            disabled={!isConnected}
          />
          <button
            type="submit"
            disabled={sendDisabled}
            style={{
              minWidth: 110,
              border: "none",
              borderRadius: 8,
              background: sendDisabled ? "#a5b4d6" : "#1f6feb",
              color: "white",
              fontWeight: 600,
              cursor: sendDisabled ? "not-allowed" : "pointer",
            }}
          >
            {isWaitingForDm ? "Thinking..." : "Send"}
          </button>
        </form>
      </section>

      {activeEvent?.mini_game_type === "qte_arrows" && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.65)",
            zIndex: 3000,
            display: "grid",
            placeItems: "center",
            padding: 20,
          }}
        >
          <div
            style={{
              width: 520,
              maxWidth: "92vw",
              background: "#0f172a",
              color: "white",
              borderRadius: 16,
              padding: 20,
              boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <p style={{ marginTop: 0, opacity: 0.85 }}>Interactive Event</p>
            <h3 style={{ marginTop: 0 }}>{activeEvent.prompt}</h3>

            <div style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap" }}>
              {activeEvent.sequence.map((key, idx) => {
                const entered = enteredKeys[idx];
                const matched = entered === key;
                return (
                  <div
                    key={`${key}-${idx}`}
                    style={{
                      minWidth: 72,
                      textAlign: "center",
                      padding: "14px 10px",
                      borderRadius: 10,
                      background: matched ? "#16a34a" : "#1e293b",
                      border: "1px solid rgba(255,255,255,0.12)",
                      fontSize: 24,
                      fontWeight: 700,
                    }}
                  >
                    {keyGlyph(key)}
                  </div>
                );
              })}
            </div>

            {eventError && (
              <p style={{ marginTop: 0, marginBottom: 12, color: "#fca5a5", fontWeight: 600 }}>
                {eventError}
              </p>
            )}

            <div style={{ width: "100%", height: 10, background: "#1e293b", borderRadius: 999, overflow: "hidden", marginBottom: 8 }}>
              <div
                style={{
                  width: `${qteProgress}%`,
                  height: "100%",
                  background: "linear-gradient(90deg, #ef4444, #f59e0b)",
                  transition: "width 50ms linear",
                }}
              />
            </div>

            <p style={{ marginBottom: 0, opacity: 0.85 }}>
              Type the arrow keys in order before time runs out. WASD also works. Wrong key resets the sequence and the timer keeps draining.
              {activeEvent.difficulty === "easy" && " Easy = 3 keys / 4.5s."}
              {activeEvent.difficulty === "normal" && " Normal = 5 keys / 5.5s."}
              {activeEvent.difficulty === "hard" && " Hard = 8 keys / 6.5s."}
            </p>
          </div>
        </div>
      )}

      {activeEvent?.mini_game_type === "rune_trace" && (
        <RuneTraceModal event={activeEvent} onResolve={resolveRuneTrace} />
      )}

      {isImageModalOpen && sceneImageUrl && (
        <div
          onClick={() => setIsImageModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.9)",
            zIndex: 2000,
            display: "grid",
            placeItems: "center",
            padding: 20,
          }}
        >
          <img src={sceneImageUrl} alt="Generated scene full size" style={{ maxWidth: "98vw", maxHeight: "95vh", objectFit: "contain" }} />
        </div>
      )}

      {isSettingsOpen && (
        <div
          onClick={cancelSettings}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.45)",
            display: "grid",
            placeItems: "center",
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 460,
              maxWidth: "90vw",
              background: "white",
              borderRadius: 14,
              boxShadow: "0 20px 45px rgba(0,0,0,0.2)",
              border: "1px solid #e4e6ef",
            }}
          >
            <div style={{ padding: "14px 16px", borderBottom: "1px solid #eef0f6", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>Customize DM</h3>
              <button onClick={cancelSettings} style={{ border: "none", background: "transparent", fontSize: 18, cursor: "pointer" }}>×</button>
            </div>

            <div style={{ padding: 16, display: "grid", gap: 12 }}>
              <div>
                <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>Tone</label>
                <select value={draftSettings.tone} onChange={(e) => setDraftSettings((s) => ({ ...s, tone: e.target.value as DmSettings["tone"] }))} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #cfd4e2" }}>
                  <option value="grim">Grim</option>
                  <option value="humorous">Humorous</option>
                  <option value="cinematic">Cinematic</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>Verbosity</label>
                <select value={draftSettings.verbosity} onChange={(e) => setDraftSettings((s) => ({ ...s, verbosity: e.target.value as DmSettings["verbosity"] }))} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #cfd4e2" }}>
                  <option value="short">Short</option>
                  <option value="medium">Medium</option>
                  <option value="long">Long</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>Rule Strictness</label>
                <select value={draftSettings.strictness} onChange={(e) => setDraftSettings((s) => ({ ...s, strictness: e.target.value as DmSettings["strictness"] }))} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #cfd4e2" }}>
                  <option value="loose">Loose</option>
                  <option value="balanced">Balanced</option>
                  <option value="strict">Strict</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>Setting Seed</label>
                <input value={draftSettings.settingSeed} onChange={(e) => setDraftSettings((s) => ({ ...s, settingSeed: e.target.value }))} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #cfd4e2" }} />
              </div>
            </div>

            <div style={{ padding: 14, borderTop: "1px solid #eef0f6", display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button onClick={cancelSettings} style={{ border: "1px solid #cfd4e2", background: "white", borderRadius: 8, padding: "8px 12px", cursor: "pointer" }}>Cancel</button>
              <button onClick={saveSettings} style={{ border: "none", background: "#1f6feb", color: "white", borderRadius: 8, padding: "8px 12px", fontWeight: 600, cursor: "pointer" }}>Save</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
