"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { runeTemplates, type Point } from "@/lib/runeTrace/runeTemplates";
import { scoreRuneTrace, type RuneScoreBreakdown } from "@/lib/runeTrace/scoring";

type RuneTracePayload = {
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

type Props = {
  event: RuneTracePayload;
  onResolve: (result: RuneScoreBreakdown) => void;
};

function normalizePoint(clientX: number, clientY: number, rect: DOMRect): Point {
  return {
    x: (clientX - rect.left) / rect.width,
    y: (clientY - rect.top) / rect.height,
  };
}

export default function RuneTraceModal({ event, onResolve }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawnStrokesRef = useRef<Point[][]>([]);
  const currentStrokeRef = useRef<Point[] | null>(null);
  const hasResolvedRef = useRef(false);

  const [phase, setPhase] = useState<"flash" | "draw">("flash");
  const [remainingMs, setRemainingMs] = useState(event.time_limit_ms);
  const [isDrawing, setIsDrawing] = useState(false);

  const template = useMemo(() => runeTemplates[event.rune_id], [event.rune_id]);
  const canvasSize = event.canvas_size ?? 360;

  useEffect(() => {
    drawnStrokesRef.current = [];
    currentStrokeRef.current = null;
    hasResolvedRef.current = false;
    setPhase("flash");
    setRemainingMs(event.time_limit_ms);
    setIsDrawing(false);
  }, [event.event_id, event.time_limit_ms]);

  useEffect(() => {
    const flashTimer = window.setTimeout(() => {
      setPhase("draw");
    }, event.flash_ms);

    return () => window.clearTimeout(flashTimer);
  }, [event.event_id, event.flash_ms]);

  const finalize = (remaining: number) => {
    if (!template || hasResolvedRef.current) return;
    hasResolvedRef.current = true;
    onResolve(
      scoreRuneTrace({
        template,
        drawnStrokes: drawnStrokesRef.current,
        timeLimitMs: event.time_limit_ms,
        remainingMs: remaining,
        accuracyWeight: event.scoring.accuracy_weight,
        completionWeight: event.scoring.completion_weight,
        speedWeight: event.scoring.speed_weight,
      }),
    );
  };

  useEffect(() => {
    if (phase !== "draw" || !template) return;

    const deadline = Date.now() + event.time_limit_ms;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, deadline - Date.now());
      setRemainingMs(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        finalize(0);
      }
    }, 40);

    return () => window.clearInterval(timer);
  }, [event.time_limit_ms, phase, template]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (template && phase === "flash") {
      ctx.strokeStyle = "rgba(251, 191, 36, 0.95)";
      ctx.lineWidth = 6;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      template.strokes.forEach((stroke) => {
        if (stroke.length === 0) return;
        ctx.beginPath();
        ctx.moveTo(stroke[0].x * canvas.width, stroke[0].y * canvas.height);
        stroke.slice(1).forEach((point) => {
          ctx.lineTo(point.x * canvas.width, point.y * canvas.height);
        });
        ctx.stroke();
      });
    }

    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    drawnStrokesRef.current.forEach((stroke) => {
      if (stroke.length === 0) return;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x * canvas.width, stroke[0].y * canvas.height);
      stroke.slice(1).forEach((point) => {
        ctx.lineTo(point.x * canvas.width, point.y * canvas.height);
      });
      ctx.stroke();
    });
  }, [phase, remainingMs, template]);

  const beginStroke = (clientX: number, clientY: number) => {
    if (phase !== "draw" || !template) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const point = normalizePoint(clientX, clientY, rect);
    const stroke = [point];
    drawnStrokesRef.current = [...drawnStrokesRef.current, stroke];
    currentStrokeRef.current = stroke;
    setIsDrawing(true);
  };

  const extendStroke = (clientX: number, clientY: number) => {
    if (!isDrawing || phase !== "draw") return;
    const canvas = canvasRef.current;
    const current = currentStrokeRef.current;
    if (!canvas || !current) return;

    const rect = canvas.getBoundingClientRect();
    current.push(normalizePoint(clientX, clientY, rect));
    const ctx = canvas.getContext("2d");
    if (!ctx || current.length < 2) return;

    const prev = current[current.length - 2];
    const next = current[current.length - 1];
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(prev.x * canvas.width, prev.y * canvas.height);
    ctx.lineTo(next.x * canvas.width, next.y * canvas.height);
    ctx.stroke();
  };

  const endStroke = () => {
    currentStrokeRef.current = null;
    setIsDrawing(false);
  };

  if (!template) {
    return null;
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.75)",
        zIndex: 3200,
        display: "grid",
        placeItems: "center",
        padding: 20,
      }}
    >
      <div
        style={{
          width: 560,
          maxWidth: "94vw",
          background: "#111827",
          color: "white",
          borderRadius: 18,
          padding: 20,
          boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
        }}
      >
        <p style={{ marginTop: 0, marginBottom: 6, opacity: 0.8 }}>Spell Casting</p>
        <h3 style={{ marginTop: 0, marginBottom: 8 }}>{event.prompt}</h3>
        <p style={{ marginTop: 0, color: "#cbd5e1" }}>
          {phase === "flash"
            ? `Memorize the ${event.spell_name} rune before it vanishes.`
            : "Draw the rune from memory. Accuracy, completion, and speed all matter."}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div style={{ background: "#1f2937", borderRadius: 12, padding: 10 }}>
            <strong style={{ display: "block", marginBottom: 4 }}>Difficulty</strong>
            <span style={{ color: "#cbd5e1" }}>{event.difficulty}</span>
          </div>
          <div style={{ background: "#1f2937", borderRadius: 12, padding: 10 }}>
            <strong style={{ display: "block", marginBottom: 4 }}>Base damage</strong>
            <span style={{ color: "#cbd5e1" }}>{event.effect_preview?.base_damage ?? "—"}</span>
          </div>
          <div style={{ background: "#1f2937", borderRadius: 12, padding: 10 }}>
            <strong style={{ display: "block", marginBottom: 4 }}>Backlash risk</strong>
            <span style={{ color: "#cbd5e1" }}>{event.effect_preview?.critical_fail_backlash ?? "—"}</span>
          </div>
        </div>

        <div
          style={{
            width: "100%",
            height: 10,
            background: "#1f2937",
            borderRadius: 999,
            overflow: "hidden",
            marginBottom: 14,
          }}
        >
          <div
            style={{
              width: `${(remainingMs / event.time_limit_ms) * 100}%`,
              height: "100%",
              background: "linear-gradient(90deg, #f97316, #ef4444)",
              transition: "width 40ms linear",
            }}
          />
        </div>

        <canvas
          ref={canvasRef}
          width={canvasSize}
          height={canvasSize}
          onMouseDown={(e) => beginStroke(e.clientX, e.clientY)}
          onMouseMove={(e) => extendStroke(e.clientX, e.clientY)}
          onMouseUp={endStroke}
          onMouseLeave={endStroke}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            if (!touch) return;
            e.preventDefault();
            beginStroke(touch.clientX, touch.clientY);
          }}
          onTouchMove={(e) => {
            const touch = e.touches[0];
            if (!touch) return;
            e.preventDefault();
            extendStroke(touch.clientX, touch.clientY);
          }}
          onTouchEnd={endStroke}
          style={{
            width: canvasSize,
            height: canvasSize,
            maxWidth: "100%",
            borderRadius: 16,
            border: "1px solid rgba(255,255,255,0.12)",
            cursor: phase === "draw" ? "crosshair" : "default",
            display: "block",
            margin: "0 auto",
            touchAction: "none",
          }}
        />

        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, alignItems: "center", gap: 12 }}>
          <span style={{ color: "#cbd5e1" }}>
            {phase === "flash" ? "Rune visible" : `${Math.ceil(remainingMs / 1000)}s remaining`}
          </span>
          <button
            onClick={() => finalize(remainingMs)}
            disabled={phase !== "draw"}
            style={{
              border: "none",
              borderRadius: 10,
              padding: "10px 14px",
              background: phase === "draw" ? "#f97316" : "#6b7280",
              color: "white",
              cursor: phase === "draw" ? "pointer" : "not-allowed",
            }}
          >
            Release Fireball
          </button>
        </div>
      </div>
    </div>
  );
}
