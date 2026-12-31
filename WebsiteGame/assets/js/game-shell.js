(function () {
  const root = document.documentElement;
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
