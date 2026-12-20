import type { FormEvent } from "react";

import type { ChatEvent } from "@/types/session";

type Props = {
  messages: ChatEvent[];
  isConnected: boolean;
  isWaitingForDm: boolean;
  input: string;
  sendDisabled: boolean;
  onInputChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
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

export default function ChatPanel({
  messages,
  isConnected,
  isWaitingForDm,
  input,
  sendDisabled,
  onInputChange,
  onSubmit,
}: Props) {
  return (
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
          messages.map((message, idx) => {
            if (message.type === "player_message") {
              return <p key={idx} style={{ margin: "8px 0", color: "#111827" }}><strong>Player:</strong> {String(message.payload.message ?? "")}</p>;
            }
            if (message.type === "roll_result") {
              return <p key={idx} style={{ margin: "8px 0", color: "#166534" }}><strong>System (Dice):</strong> {formatRollLine(message.payload)}</p>;
            }
            if (message.type === "narration") {
              const spellName = message.payload.spell_name ? `${String(message.payload.spell_name)}: ` : "";
              return <p key={idx} style={{ margin: "8px 0", color: "#1e3a8a" }}><strong>DM:</strong> {spellName}{String(message.payload.message ?? "").replace(/^DM says:\s*/i, "")}</p>;
            }
            if (message.type === "system") {
              return <p key={idx} style={{ margin: "8px 0", color: "#6b7280" }}><strong>System:</strong> {String(message.payload.message ?? "")}</p>;
            }
            return <pre key={idx} style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(message, null, 2)}</pre>;
          })
        )}

        {isWaitingForDm && <p style={{ marginTop: 10, color: "#555", fontStyle: "italic" }}>DM is thinking...</p>}
      </div>

      <form onSubmit={onSubmit} style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input
          style={{ flex: 1, padding: 10, border: "1px solid #cfd4e2", borderRadius: 8, background: "white" }}
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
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
  );
}
