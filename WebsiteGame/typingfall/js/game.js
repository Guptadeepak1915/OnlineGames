(function () {
  "use strict";

  const data = window.TypingFallData;
  const WORD_POOLS = data.WORD_POOLS;
  const LEVELS = data.LEVELS;

  const fullscreenStage = document.getElementById("fullscreenStage");
  const fullscreenBtn = document.getElementById("fullscreenBtn");
  const arena = document.getElementById("arena");
  const input = document.getElementById("wordInput");
  const scoreEl = document.getElementById("score");
  const levelNameEl = document.getElementById("levelName");
  const levelNumEl = document.getElementById("levelNum");
  const levelProgressFill = document.getElementById("levelProgressFill");
  const levelBanner = document.getElementById("levelBanner");
  const levelBannerTitle = document.getElementById("levelBannerTitle");
  const levelBannerSub = document.getElementById("levelBannerSub");
  const levelPicker = document.getElementById("levelPicker");
  const livesEl = document.getElementById("lives");
  const streakEl = document.getElementById("streak");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseLevelInfo = document.getElementById("pauseLevelInfo");
  const menu = document.getElementById("menu");
  const pauseMenu = document.getElementById("pauseMenu");
  const over = document.getElementById("gameOver");
  const toast = document.getElementById("toast");

  const maxLives = 3;
  const dangerBottomOffset = 37; // top edge of .danger-line (bottom: 34px, height: 3px)
  const bestKey = "typingfall_best";
  const bestLevelKey = "typingfall_best_level";

  let wordsData = [];
  let score = 0;
  let lives = maxLives;
  let streak = 0;
  let cleared = 0;
  let selectedStartLevel = 1;
  let currentLevelIndex = 0;
  let wordsInLevel = 0;
  let highestLevelReached = 1;
  let running = false;
  let paused = false;
  let lastTime = 0;
  let spawnTimer = 0;
  let raf = 0;
  let focusTimer = 0;
  let bannerTimer = 0;

  function getLevel() {
    return LEVELS[currentLevelIndex] || LEVELS[0];
  }

  function best() {
    try {
      return Math.max(0, parseInt(localStorage.getItem(bestKey) || "0", 10) || 0);
    } catch (_) {
      return 0;
    }
  }

  function setBest(value) {
    try {
      localStorage.setItem(bestKey, String(value));
    } catch (_) {}
  }

  function bestLevel() {
    try {
      const val = parseInt(localStorage.getItem(bestLevelKey) || "1", 10) || 1;
      return Math.max(1, Math.min(LEVELS.length, val));
    } catch (_) {
      return 1;
    }
  }

  function setBestLevel(value) {
    try {
      localStorage.setItem(bestLevelKey, String(value));
    } catch (_) {}
  }

  function renderLevelPicker() {
    levelPicker.innerHTML = "";
    LEVELS.forEach((lvl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-pill" + (lvl.id === selectedStartLevel ? " active" : "");
      btn.setAttribute("aria-pressed", lvl.id === selectedStartLevel ? "true" : "false");
      btn.title = "Level " + lvl.id + ": " + lvl.name + " (" + lvl.subtitle + ")";

      const strong = document.createElement("strong");
      strong.textContent = String(lvl.id);
      const small = document.createElement("small");
      small.textContent = lvl.name;
      btn.appendChild(strong);
      btn.appendChild(small);

      btn.addEventListener("click", () => {
        selectedStartLevel = lvl.id;
        currentLevelIndex = lvl.id - 1;
        arena.setAttribute("data-level", String(lvl.id));
        renderLevelPicker();
        updateHud();
      });

      levelPicker.appendChild(btn);
    });
  }

  function updateHud() {
    const lvl = getLevel();
    const safeLives = Math.max(0, Math.min(maxLives, lives));
    scoreEl.textContent = score;
    levelNameEl.textContent = lvl.name;
    levelNumEl.textContent = lvl.id;
    livesEl.textContent = "♥".repeat(safeLives) + "♡".repeat(maxLives - safeLives);
    streakEl.textContent = streak;
    pauseLevelInfo.textContent = "Level " + lvl.id + " · " + lvl.name + " (" + lvl.multiplier + "x)";

    let pct = 100;
    if (isFinite(lvl.wordsToNext)) {
      pct = Math.max(0, Math.min(100, (wordsInLevel / lvl.wordsToNext) * 100));
    }
    levelProgressFill.style.width = pct + "%";
    arena.setAttribute("data-level", String(lvl.id));
  }

  function refreshBestLabels() {
    const value = best();
    const topLvl = bestLevel();
    document.getElementById("hdrBest").textContent = value;
    document.getElementById("menuBest").textContent = value;
    document.getElementById("menuBestLevel").textContent = topLvl;
  }

  function updatePauseButton() {
    pauseBtn.disabled = !running;
    pauseBtn.textContent = paused ? "▶" : "Ⅱ";
    pauseBtn.setAttribute("aria-label", paused ? "Resume game" : "Pause game");
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 950);
  }

  function showLevelBanner(lvl, bonusLife) {
    levelBannerTitle.textContent = "LEVEL " + lvl.id;
    levelBannerSub.textContent = bonusLife
      ? lvl.name.toUpperCase() + " · +1 LIFE"
      : lvl.name.toUpperCase();
    levelBanner.classList.remove("hidden");
    // Restart animation cleanly
    void levelBanner.offsetWidth;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => levelBanner.classList.add("hidden"), 1400);
  }

  function flashArenaHit() {
    arena.classList.remove("hit");
    void arena.offsetWidth;
    arena.classList.add("hit");
  }

  function shakeInput() {
    input.classList.remove("wrong");
    void input.offsetWidth;
    input.classList.add("wrong");
  }

  function clearArenaWordNodes() {
    arena.querySelectorAll(".falling-word").forEach((el) => el.remove());
  }

  function buildPoolForLevel(lvl) {
    let pool = [];
    lvl.pools.forEach((name) => {
      if (WORD_POOLS[name]) pool = pool.concat(WORD_POOLS[name]);
    });
    return pool.length > 0 ? pool : WORD_POOLS.easy;
  }

  function pickWord() {
    const pool = buildPoolForLevel(getLevel());
    const active = new Set(wordsData.map((w) => w.word));
    const available = pool.filter((w) => !active.has(w));
    const source = available.length > 0 ? available : pool;
    return source[Math.floor(Math.random() * source.length)];
  }

  function setWordContent(item, typed) {
    const el = item.el;
    const isMatch = typed.length > 0 && item.word.startsWith(typed);
    el.classList.toggle("matching", isMatch);

    if (isMatch) {
      el.textContent = "";
      const typedSpan = document.createElement("span");
      typedSpan.className = "typed";
      typedSpan.textContent = item.word.slice(0, typed.length);
      const restSpan = document.createElement("span");
      restSpan.className = "rest";
      restSpan.textContent = item.word.slice(typed.length);
      el.appendChild(typedSpan);
      el.appendChild(restSpan);
    } else {
      el.textContent = item.word;
    }
  }

  function clampWordX(item) {
    const width = arena.clientWidth || 320;
    const half = item.el.offsetWidth / 2 + 8;
    const minX = Math.min(width / 2, half);
    const maxX = Math.max(width / 2, width - half);
    item.x = Math.min(maxX, Math.max(minX, item.x));
    item.el.style.left = item.x + "px";
  }

  function spawnWord() {
    if (!running || paused) return;
    const lvl = getLevel();
    if (wordsData.length >= lvl.maxWords) return;

    const word = pickWord();
    const el = document.createElement("div");
    el.className = "falling-word";
    el.textContent = word;
    el.style.left = "50%";
    el.style.top = "-42px";
    arena.appendChild(el);

    const width = arena.clientWidth || 320;
    const half = Math.min(width / 2, el.offsetWidth / 2 + 8);
    const span = Math.max(0, width - half * 2);
    const x = half + Math.random() * span;
    const y = -el.offsetHeight - 4;

    el.style.left = x + "px";
    el.style.top = y + "px";

    const item = { word, el, x, y, height: el.offsetHeight || 38 };
    wordsData.push(item);

    const typed = input.value.trim().toLowerCase();
    if (typed.length > 0) setWordContent(item, typed);
  }

  function updateMatchingHighlights() {
    const typed = input.value.trim().toLowerCase();
    wordsData.forEach((item) => setWordContent(item, typed));
  }

  function findLowestExactMatch(value) {
    let bestMatch = null;
    for (let i = 0; i < wordsData.length; i++) {
      const item = wordsData[i];
      if (item.word === value) {
        if (!bestMatch || item.y > bestMatch.y) {
          bestMatch = item;
        }
      }
    }
    return bestMatch;
  }

  function checkLevelUp() {
    const lvl = getLevel();
    if (!isFinite(lvl.wordsToNext)) return;
    if (wordsInLevel >= lvl.wordsToNext && currentLevelIndex + 1 < LEVELS.length) {
      currentLevelIndex++;
      wordsInLevel = 0;
      const nextLvl = getLevel();
      if (nextLvl.id > highestLevelReached) highestLevelReached = nextLvl.id;
      if (nextLvl.id > bestLevel()) setBestLevel(nextLvl.id);

      let gainedLife = false;
      if (lives < maxLives) {
        lives++;
        gainedLife = true;
      }

      spawnTimer = 0;
      showLevelBanner(nextLvl, gainedLife);
      showToast(
        gainedLife
          ? "Level " + nextLvl.id + ": " + nextLvl.name + " (+1 Life!)"
          : "Level " + nextLvl.id + ": " + nextLvl.name + "!"
      );
    }
  }

  function clearWord(item) {
    const lvl = getLevel();
    streak++;
    cleared++;
    wordsInLevel++;

    const lengthPoints = item.word.length * 5;
    const streakPoints = Math.min(streak * 2, 30);
    const dangerY = Math.max(120, arena.clientHeight - dangerBottomOffset);
    const progress = Math.max(0, Math.min(1, (item.y + item.height) / dangerY));
    const speedBonus = Math.round((1 - progress) * 10);
    const gained = Math.round((lengthPoints + streakPoints + speedBonus) * lvl.multiplier);

    score += gained;
    item.el.classList.add("cleared");
    const node = item.el;
    setTimeout(() => node.remove(), 220);
    wordsData = wordsData.filter((w) => w !== item);

    checkLevelUp();
    updateHud();
    showToast("+" + gained);
  }

  function loseLife(item) {
    if (!running) return;
    lives = Math.max(0, lives - 1);
    streak = 0;
    item.el.remove();
    wordsData = wordsData.filter((w) => w !== item);
    updateHud();
    flashArenaHit();
    showToast("A word escaped!");
    if (navigator.vibrate) {
      try {
        navigator.vibrate(80);
      } catch (_) {}
    }
    if (lives <= 0) {
      endGame();
    }
  }

  function difficulty() {
    const lvl = getLevel();
    // On final endless level (Turbo), ramp speed gently every few cleared words
    const extraSteps = !isFinite(lvl.wordsToNext) ? Math.floor(wordsInLevel / 6) : 0;
    const heightScale = Math.max(0.85, Math.min(1.45, (arena.clientHeight || 420) / 420));
    return {
      speed: (lvl.speed + Math.min(extraSteps * 4, 28)) * heightScale,
      interval: Math.max(540, lvl.interval - Math.min(extraSteps * 30, 180))
    };
  }

  function loop(time) {
    if (!running || paused) return;
    if (!lastTime) lastTime = time;
    const dt = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    const d = difficulty();
    spawnTimer += dt * 1000;
    if (spawnTimer >= d.interval) {
      spawnTimer = 0;
      spawnWord();
    }

    const dangerY = arena.clientHeight - dangerBottomOffset;
    const snapshot = wordsData.slice();
    for (let i = 0; i < snapshot.length; i++) {
      if (!running || paused) break;
      const item = snapshot[i];
      item.y += d.speed * dt;
      item.el.style.top = item.y + "px";
      const bottom = item.y + item.height;
      item.el.classList.toggle("urgent", bottom >= dangerY - 70);
      if (bottom >= dangerY) {
        loseLife(item);
      }
    }

    if (running && !paused) {
      raf = requestAnimationFrame(loop);
    }
  }

  function startGame() {
    cancelAnimationFrame(raf);
    clearTimeout(focusTimer);
    clearTimeout(bannerTimer);
    clearArenaWordNodes();
    wordsData = [];
    score = 0;
    lives = maxLives;
    streak = 0;
    cleared = 0;
    currentLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, selectedStartLevel - 1));
    wordsInLevel = 0;
    highestLevelReached = getLevel().id;
    spawnTimer = 0;
    lastTime = 0;
    running = true;
    paused = false;

    input.value = "";
    input.disabled = false;
    input.classList.remove("wrong");
    arena.classList.remove("hit");
    menu.classList.add("hidden");
    over.classList.add("hidden");
    pauseMenu.classList.add("hidden");

    updateHud();
    updatePauseButton();
    showLevelBanner(getLevel(), false);
    spawnWord();
    raf = requestAnimationFrame(loop);
    focusTimer = setTimeout(() => {
      if (running && !paused) input.focus();
    }, 80);
  }

  function openMenu() {
    running = false;
    paused = false;
    cancelAnimationFrame(raf);
    clearTimeout(focusTimer);
    clearTimeout(bannerTimer);
    clearArenaWordNodes();
    wordsData = [];
    input.value = "";
    input.disabled = true;
    levelBanner.classList.add("hidden");
    pauseMenu.classList.add("hidden");
    over.classList.add("hidden");
    menu.classList.remove("hidden");
    currentLevelIndex = selectedStartLevel - 1;
    wordsInLevel = 0;
    updateHud();
    updatePauseButton();
    renderLevelPicker();
    refreshBestLabels();
  }

  function endGame() {
    if (!running && !over.classList.contains("hidden")) return;
    running = false;
    window.GameHubMatch?.submit(score, "points");
    paused = false;
    cancelAnimationFrame(raf);
    clearTimeout(focusTimer);
    clearTimeout(bannerTimer);
    clearArenaWordNodes();
    wordsData = [];
    input.value = "";
    input.disabled = true;
    levelBanner.classList.add("hidden");
    updatePauseButton();

    const oldBest = best();
    const isNewBest = score > oldBest;
    if (isNewBest) setBest(score);
    if (highestLevelReached > bestLevel()) setBestLevel(highestLevelReached);
    refreshBestLabels();

    document.getElementById("finalScore").textContent = score;
    document.getElementById("overBest").textContent = best();
    document.getElementById("overLevel").textContent = highestLevelReached;
    document.getElementById("overWords").textContent = cleared;
    document.getElementById("overMessage").textContent = cleared
      ? "Reached Level " + highestLevelReached + " (" + LEVELS[highestLevelReached - 1].name + ")! Keep climbing."
      : "The first word got away. Try again!";
    document.getElementById("newBest").classList.toggle("hidden", !isNewBest);
    pauseMenu.classList.add("hidden");
    over.classList.remove("hidden");
  }

  function pauseGame() {
    if (!running || paused) return;
    paused = true;
    cancelAnimationFrame(raf);
    input.disabled = true;
    updatePauseButton();
    pauseMenu.classList.remove("hidden");
  }

  function resumeGame() {
    if (!running || !paused) return;
    paused = false;
    lastTime = 0;
    input.disabled = false;
    updatePauseButton();
    pauseMenu.classList.add("hidden");
    raf = requestAnimationFrame(loop);
    input.focus();
  }

  function togglePause() {
    if (!running) return;
    if (paused) resumeGame();
    else pauseGame();
  }

  function trySubmitInput(fromEnter) {
    if (!running || paused) return;
    const value = input.value.trim().toLowerCase();
    const exact = value ? findLowestExactMatch(value) : null;
    if (exact) {
      clearWord(exact);
      input.value = "";
      updateMatchingHighlights();
      return;
    }

    if (fromEnter && value.length > 0) {
      shakeInput();
      showToast("No matching word");
      input.value = "";
      updateMatchingHighlights();
    } else {
      updateMatchingHighlights();
    }
  }

  function fallbackCopy(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {}
    document.body.removeChild(area);
    showToast(ok ? "Score copied!" : "Could not copy score");
  }

  function shareScore() {
    const url = window.location.href;
    const text =
      "I scored " +
      score +
      " points, reached Level " +
      highestLevelReached +
      " (" +
      LEVELS[highestLevelReached - 1].name +
      ") and cleared " +
      cleared +
      " words in Typing Fall!";
    if (navigator.share) {
      navigator.share({ title: "Typing Fall", text, url }).catch((err) => {
        if (err && err.name === "AbortError") return;
        fallbackCopy(text + " " + url);
      });
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text + " " + url)
        .then(() => showToast("Score copied!"))
        .catch(() => fallbackCopy(text + " " + url));
    } else {
      fallbackCopy(text + " " + url);
    }
  }

  function syncViewportHeight() {
    if (!fullscreenStage) return;
    if (window.visualViewport && window.visualViewport.height) {
      fullscreenStage.style.height = Math.round(window.visualViewport.height) + "px";
    } else {
      fullscreenStage.style.height = "";
    }
    wordsData.forEach(clampWordX);
  }

  function updateFullscreenButton() {
    if (!fullscreenBtn) return;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    fullscreenBtn.textContent = isFs ? "✕" : "⛶";
    fullscreenBtn.setAttribute("aria-label", isFs ? "Exit fullscreen" : "Enter fullscreen");
    fullscreenBtn.title = isFs ? "Exit Fullscreen" : "Toggle Fullscreen";
  }

  function toggleFullscreen() {
    const target = fullscreenStage || document.documentElement;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (isFs) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(document)).catch(() => {});
    } else {
      const req = target.requestFullscreen || target.webkitRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(target)).catch(() => {
          showToast("Fullscreen not supported here");
        });
      } else {
        showToast("Fullscreen not supported here");
      }
    }
  }

  // Events
  input.addEventListener("input", () => trySubmitInput(false));
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      trySubmitInput(true);
    }
  });

  arena.addEventListener("click", () => {
    if (running && !paused) input.focus();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && running) {
      e.preventDefault();
      togglePause();
    }
  });

  window.addEventListener("resize", syncViewportHeight);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", syncViewportHeight);
  }
  document.addEventListener("fullscreenchange", updateFullscreenButton);
  document.addEventListener("webkitfullscreenchange", updateFullscreenButton);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running && !paused) {
      pauseGame();
    }
  });

  if (fullscreenBtn) fullscreenBtn.addEventListener("click", toggleFullscreen);
  document.getElementById("playBtn").addEventListener("click", startGame);
  document.getElementById("againBtn").addEventListener("click", startGame);
  document.getElementById("pauseMenuBtn").addEventListener("click", openMenu);
  document.getElementById("overMenuBtn").addEventListener("click", openMenu);
  pauseBtn.addEventListener("click", togglePause);
  document.getElementById("resumeBtn").addEventListener("click", resumeGame);
  document.getElementById("pauseRestartBtn").addEventListener("click", startGame);
  document.getElementById("shareBtn").addEventListener("click", shareScore);

  // Initialize UI
  syncViewportHeight();
  updateFullscreenButton();
  renderLevelPicker();
  updateHud();
  updatePauseButton();
  refreshBestLabels();
  window.__gameHubForceStop = endGame;
})();
