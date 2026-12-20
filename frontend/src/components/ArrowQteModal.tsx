import type { ArrowQteEventPayload } from "@/types/session";

type Props = {
  event: ArrowQteEventPayload;
  enteredKeys: string[];
  eventError: string;
  qteProgress: number;
};

function keyGlyph(key: string) {
  if (key === "ArrowUp") return "↑";
  if (key === "ArrowDown") return "↓";
  if (key === "ArrowLeft") return "←";
  if (key === "ArrowRight") return "→";
  return key;
}

export default function ArrowQteModal({ event, enteredKeys, eventError, qteProgress }: Props) {
  return (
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
        <h3 style={{ marginTop: 0 }}>{event.prompt}</h3>

        <div style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap" }}>
          {event.sequence.map((key, idx) => {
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
          {event.difficulty === "easy" && " Easy = 3 keys / 4.5s."}
          {event.difficulty === "normal" && " Normal = 5 keys / 5.5s."}
          {event.difficulty === "hard" && " Hard = 8 keys / 6.5s."}
        </p>
      </div>
    </div>
  );
}
