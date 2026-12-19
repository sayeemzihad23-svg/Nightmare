import "./style.css";

import { NightmareGame } from "./game.js";

async function boot() {
  const loadingText = document.getElementById(
    "loading-text"
  );

  try {
    const game = new NightmareGame();

    await game.initialize();
  } catch (error) {
    console.error("Unable to start Nightmare:", error);

    loadingText.textContent =
      "The game could not initialize. " +
      "Check WebGL support and reload the page.";

    document.getElementById(
      "loading"
    ).classList.remove("hidden");

    const retry = document.createElement("button");

    retry.textContent = "RETRY";

    retry.style.marginTop = "18px";
    retry.style.textAlign = "center";

    retry.addEventListener("click", () => {
      window.location.reload();
    });

    loadingText.parentElement.appendChild(retry);
  }
}

boot();
