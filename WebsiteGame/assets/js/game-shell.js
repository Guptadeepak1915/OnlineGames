(function () {
  const root = document.documentElement;
  const replayGame = sessionStorage.getItem("gameHubReplayGame");
  if (replayGame) {
    sessionStorage.removeItem("gameHubReplayGame");
    let replaySettings = {};
    try { replaySettings = JSON.parse(sessionStorage.getItem("gameHubReplaySettings") || "{}"); } catch (_) {}
    sessionStorage.removeItem("gameHubReplaySettings");
    const parts = location.pathname.split("/").filter(Boolean);
    const pathGame = parts.at(-1) === "index.html" ? parts.at(-2) : parts.at(-1);
    if (pathGame === replayGame) {
      const choose = (selector, key, value) => {
        const controls = [...document.querySelectorAll(selector)];
        const selected = controls.find((control) => control.dataset[key] === String(value));
        selected?.click();
        controls.forEach((control) => { control.disabled = true; });
      };
      const replayActions = {
        "2048merge": () => document.getElementById("g2Again")?.click(),
        fliprun: () => document.getElementById("playBtn")?.click(),
        memorymatch: () => document.getElementById("playBtn")?.click(),
        numfill: () => document.getElementById("playBtn")?.click(),
        bricksbreakerquest: () => document.getElementById("playBtn")?.click(),
        wordfill: () => document.getElementById("playBtn")?.click(),
        snakerush: () => document.getElementById("snPlay")?.click(),
        fourinarow: () => choose("#menu [data-diff]", "diff", replaySettings.difficulty || "easy"),
        sudoku: () => {
          choose("#diffOpts [data-diff]", "diff", replaySettings.difficulty || "easy");
          document.getElementById("btnPractice")?.click();
        },
        slidingpuzzlemaster: () => {
          choose(".level[data-size]", "size", replaySettings.boardSize || 4);
          document.getElementById("btnPlay")?.click();
        },
        woodennumberpuzzle: () => {
          choose(".level[data-size]", "size", replaySettings.boardSize || 4);
          document.getElementById("btnPlay")?.click();
        },
        woodblock: () => document.getElementById("btnPlay")?.click(),
        fruitslice: () => document.getElementById("playBtn")?.click(),
        targethit: () => document.getElementById("playBtn")?.click(),
        typingfall: () => document.getElementById("playBtn")?.click(),
      };
      replayActions[replayGame]?.();
    }
  }
  const header = document.querySelector("header, .site-header, .topbar");
  if (!header) return;

  const existingBack = document.querySelector("#backBtn");
  const allGames = [...header.querySelectorAll("a[href]")].find((link) =>
    /all games/i.test(link.textContent),
  );
  if (allGames) {
    allGames.textContent = "← Back";
    allGames.setAttribute("aria-label", "Back to all games");
    allGames.title = "Back to all games";
    allGames.classList.add("game-shell-button");
  } else if (existingBack) {
    existingBack.textContent = "← Back";
    existingBack.classList.add("game-shell-button");
  } else if (!document.querySelector(".site-navigation #backBtn")) {
    const back = document.createElement("a");
    back.className = "game-shell-button";
    back.href = "../index.html";
    back.textContent = "← Back";
    back.setAttribute("aria-label", "Back to all games");
    const target =
      header.querySelector(
        ".header-right, .hdr-right, .header-actions, .top-actions",
      ) || header;
    target.prepend(back);
  }

  let actions = header.querySelector(".game-shell-actions");
  if (!actions) {
    actions = document.createElement("span");
    actions.className = "game-shell-actions";
    const target =
      header.querySelector(
        ".header-right, .hdr-right, .header-actions, .top-actions",
      ) || header;
    target.appendChild(actions);
  }

  const playersLink = document.createElement("a");
  playersLink.className = "game-shell-button game-shell-players";
  playersLink.href = "../friends.html";
  playersLink.textContent = "Players";
  playersLink.setAttribute("aria-label", "Players and friends online");
  actions.appendChild(playersLink);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "game-shell-button game-shell-fullscreen";
  toggle.innerHTML =
    '<span class="game-shell-fullscreen-label">Fullscreen</span>';
  toggle.setAttribute("aria-label", "Enter fullscreen");
  toggle.title = "Enter fullscreen";
  actions.appendChild(toggle);

  const mobileQuery = window.matchMedia("(max-width: 800px), (pointer: coarse)");
  let mobileImmersive = mobileQuery.matches;

  function sync() {
    const active = !!document.fullscreenElement || mobileImmersive;
    root.classList.toggle("game-immersive", active);
    toggle.classList.toggle("is-active", active);
    toggle.setAttribute(
      "aria-label",
      active ? "Exit fullscreen" : "Enter fullscreen",
    );
    toggle.title = active ? "Exit fullscreen" : "Enter fullscreen";
    toggle.querySelector(".game-shell-fullscreen-label").textContent = active
      ? "Exit fullscreen"
      : "Fullscreen";
  }

  toggle.addEventListener("click", async () => {
    if (mobileQuery.matches) {
      mobileImmersive = !mobileImmersive;
      sync();
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else
        await document.documentElement.requestFullscreen({
          navigationUI: "hide",
        });
    } catch (error) {
      mobileImmersive = true;
      sync();
    }
  });
  mobileQuery.addEventListener("change", (event) => {
    mobileImmersive = event.matches;
    sync();
  });
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !document.fullscreenElement) {
      mobileImmersive = false;
      sync();
    }
  });
  sync();

  if (new URLSearchParams(location.search).has("match")) {
    import("./score-match.js");
  }
})();
