import type { ReactNode } from "react";
import { overlaysBefore, overlaysAfter } from "./legacy-markup";

interface DialogLayerProps {
  children: ReactNode;
}

export default function DialogLayer({ children }: DialogLayerProps) {
  return (
    <>
      <div className="legacy-content" dangerouslySetInnerHTML={{ __html: overlaysBefore }} />
      {children}
      <div className="legacy-content" dangerouslySetInnerHTML={{ __html: overlaysAfter }} />
    </>
  );
}
