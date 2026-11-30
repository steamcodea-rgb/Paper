import type { CSSProperties } from "react";

const frameStyle: CSSProperties = {
  display: "block",
  width: "100%",
  height: "100%",
  border: 0,
  background: "#0c1736",
};

export default function LegacyWorkspace() {
  return (
    <iframe
      className="legacy-workspace"
      src="/legacy.html"
      title="Paper workspace"
      allow="clipboard-read; clipboard-write"
      referrerPolicy="same-origin"
      style={frameStyle}
    />
  );
}
