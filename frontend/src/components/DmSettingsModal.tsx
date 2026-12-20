import type { DmSettings } from "@/types/session";

type Props = {
  draftSettings: DmSettings;
  onClose: () => void;
  onSave: () => void;
  onChange: (next: DmSettings) => void;
};

export default function DmSettingsModal({ draftSettings, onClose, onSave, onChange }: Props) {
  return (
    <div
      onClick={onClose}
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
          <button onClick={onClose} style={{ border: "none", background: "transparent", fontSize: 18, cursor: "pointer" }}>×</button>
        </div>

        <div style={{ padding: 16, display: "grid", gap: 12 }}>
          <div>
            <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>Tone</label>
            <select value={draftSettings.tone} onChange={(e) => onChange({ ...draftSettings, tone: e.target.value as DmSettings["tone"] })} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #cfd4e2" }}>
              <option value="grim">Grim</option>
              <option value="humorous">Humorous</option>
              <option value="cinematic">Cinematic</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>Verbosity</label>
            <select value={draftSettings.verbosity} onChange={(e) => onChange({ ...draftSettings, verbosity: e.target.value as DmSettings["verbosity"] })} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #cfd4e2" }}>
              <option value="short">Short</option>
              <option value="medium">Medium</option>
              <option value="long">Long</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>Rule Strictness</label>
            <select value={draftSettings.strictness} onChange={(e) => onChange({ ...draftSettings, strictness: e.target.value as DmSettings["strictness"] })} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #cfd4e2" }}>
              <option value="loose">Loose</option>
              <option value="balanced">Balanced</option>
              <option value="strict">Strict</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>Setting Seed</label>
            <input value={draftSettings.settingSeed} onChange={(e) => onChange({ ...draftSettings, settingSeed: e.target.value })} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #cfd4e2" }} />
          </div>
        </div>

        <div style={{ padding: 14, borderTop: "1px solid #eef0f6", display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button onClick={onClose} style={{ border: "1px solid #cfd4e2", background: "white", borderRadius: 8, padding: "8px 12px", cursor: "pointer" }}>Cancel</button>
          <button onClick={onSave} style={{ border: "none", background: "#1f6feb", color: "white", borderRadius: 8, padding: "8px 12px", fontWeight: 600, cursor: "pointer" }}>Save</button>
        </div>
      </div>
    </div>
  );
}
