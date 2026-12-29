import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import RccFlybackPcb from "./RccFlybackPcb";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RccFlybackPcb />
  </StrictMode>,
);
