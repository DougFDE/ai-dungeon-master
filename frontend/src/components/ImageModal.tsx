type Props = {
  imageUrl: string;
  onClose: () => void;
};

export default function ImageModal({ imageUrl, onClose }: Props) {
  return (
    <div
      onClick={onClose}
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
      <img src={imageUrl} alt="Generated scene full size" style={{ maxWidth: "98vw", maxHeight: "95vh", objectFit: "contain" }} />
    </div>
  );
}
