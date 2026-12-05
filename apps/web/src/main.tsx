import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { getCoreBootstrapInfo } from "@verispan/core";

function BootstrapApp() {
  const { schemaVersion } = getCoreBootstrapInfo();
  return (
    <main>
      <h1>VeriSpan-AR</h1>
      <p>Toolchain bootstrap active (schema placeholder: {schemaVersion}).</p>
    </main>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <BootstrapApp />
    </StrictMode>
  );
}
