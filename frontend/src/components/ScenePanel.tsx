import type { DmSettings } from "@/types/session";

type Props = {
  dmSettings: DmSettings;
  sceneImageUrl: string;
  isRenderingScene: boolean;
  sceneError: string;
  imageProgress: number;
  onGenerateScene: () => void;
  onOpenSettings: () => void;
  onOpenImageModal: () => void;
};

export default function ScenePanel({
  dmSettings,
  sceneImageUrl,
  isRenderingScene,
  sceneError,
  imageProgress,
  onGenerateScene,
  onOpenSettings,
  onOpenImageModal,
}: Props) {
  return (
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
            onClick={onGenerateScene}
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
            onClick={onOpenSettings}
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
              onClick={onOpenImageModal}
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
  );
}
