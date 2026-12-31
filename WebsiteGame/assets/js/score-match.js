import {
  auth,
  db,
  backendReady,
  onAuthStateChanged,
  ref,
  onValue,
  onDisconnect,
  set,
  serverTimestamp,
} from "./firebase-client.js";

const params = new URLSearchParams(location.search);
const matchId = params.get("match");
const pathParts = location.pathname.split("/").filter(Boolean);
const currentGame = pathParts.at(-1) === "index.html" ? pathParts.at(-2) : pathParts.at(-1);
if (matchId) {
  const pending = [];
  let localSubmit = null;
  let localStop = window.__gameHubForceStop || null;
  let opponentFinished = false;
  let stoppingForOpponent = false;
  let matchGameStarted = false;
  let wrongGameBlocked = false;
  const panel = document.createElement("aside");
  panel.className = "gamehub-match-panel";
  panel.setAttribute("aria-live", "polite");
  panel.textContent = "Connecting to your live score match…";
  document.body.appendChild(panel);
  const style = document.createElement("style");
  style.textContent = `.gamehub-match-panel{position:fixed;z-index:99999;right:12px;bottom:12px;width:min(350px,calc(100vw - 24px));padding:14px 16px;border:1px solid #6659a5;border-radius:16px;background:#171132;color:#f5f2ff;box-shadow:0 12px 36px #0008;font:700 14px/1.45 system-ui,sans-serif}.gamehub-match-panel strong{display:block;margin-bottom:4px;color:#3df2e0;font-size:16px}.gamehub-match-panel .match-scores{display:flex;gap:12px;margin-top:8px}.gamehub-match-panel .match-scores span{flex:1;padding:8px;border-radius:9px;background:#0e0a20;text-align:center}.gamehub-match-panel .match-result{margin-top:8px;color:#ffd23f;font-size:18px}.gamehub-match-panel .match-ranking{display:grid;gap:4px;margin-top:8px;padding-top:8px;border-top:1px solid #3a2d7a}.gamehub-result-shade{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:20px;background:#080511bb;backdrop-filter:blur(5px)}.gamehub-result-card{width:min(440px,100%);padding:24px;border:1px solid #7664d8;border-radius:22px;background:#171132;color:#f5f2ff;box-shadow:0 22px 70px #000b;text-align:center;font:600 16px/1.5 system-ui,sans-serif}.gamehub-result-card h2{margin:0 0 14px;color:#ffd23f;font-size:clamp(24px,6vw,34px)}.gamehub-result-card .match-ranking{margin:14px 0;text-align:left}.gamehub-play-again{margin-top:16px;padding:12px 24px;border:0;border-radius:12px;background:#3df2e0;color:#111;font:800 16px system-ui,sans-serif;cursor:pointer}.gamehub-result-close{position:absolute;top:8px;right:10px;width:38px;height:38px;border:0;border-radius:50%;background:#ffffff12;color:#fff;font:28px/1 system-ui,sans-serif;cursor:pointer}.gamehub-result-close:hover{background:#ffffff24}`;
  document.head.appendChild(style);

  function chooseAndLock(selector, attribute, value) {
    const options = [...document.querySelectorAll(selector)];
    const selected = options.find((option) => option.dataset[attribute] === String(value));
    selected?.click();
    options.forEach((option) => { option.disabled = true; });
  }

  function startInvitedGame(game, settings = {}) {
    if (matchGameStarted) return;
    matchGameStarted = true;
    // Every invite is bound to its room's game. Start that game's existing
    // first-run action after the room confirms the route and match are valid.
    const startActions = {
      fliprun: () => document.getElementById("playBtn")?.click(),
      memorymatch: () => document.getElementById("playBtn")?.click(),
      numfill: () => document.getElementById("playBtn")?.click(),
      bricksbreakerquest: () => document.getElementById("playBtn")?.click(),
      wordfill: () => document.getElementById("playBtn")?.click(),
      snakerush: () => document.getElementById("snPlay")?.click(),
      fourinarow: () => {
        const difficulty = ["easy", "medium", "hard"].includes(settings.difficulty) ? settings.difficulty : "easy";
        chooseAndLock("#menu [data-diff], [data-diff]", "diff", difficulty);
      },
      sudoku: () => {
        const difficulty = ["easy", "medium", "hard"].includes(settings.difficulty) ? settings.difficulty : "easy";
        chooseAndLock("#diffOpts [data-diff]", "diff", difficulty);
        document.getElementById("btnPractice")?.click();
      },
      slidingpuzzlemaster: () => {
        chooseAndLock(".level[data-size]", "size", [3, 4, 5].includes(Number(settings.boardSize)) ? settings.boardSize : 4);
        document.getElementById("btnPlay")?.click();
      },
      woodennumberpuzzle: () => {
        chooseAndLock(".level[data-size]", "size", [3, 4, 5].includes(Number(settings.boardSize)) ? settings.boardSize : 4);
        document.getElementById("btnPlay")?.click();
      },
      woodblock: () => document.getElementById("btnPlay")?.click(),
      fruitslice: () => document.getElementById("playBtn")?.click(),
      targethit: () => document.getElementById("playBtn")?.click(),
      typingfall: () => document.getElementById("playBtn")?.click(),
      onelinepuzzle: () => document.getElementById("playBtn")?.click(),
    };
    startActions[game]?.();
  }

  function blockWrongGame() {
    if (wrongGameBlocked) return;
    wrongGameBlocked = true;
    const blocker = document.createElement("div");
    blocker.className = "gamehub-match-blocker";
    blocker.textContent = "This invite is locked to a different game. Return to your friends page and reopen the invite.";
    Object.assign(blocker.style, {
      position: "fixed", inset: "0", zIndex: "99998", display: "grid",
      placeItems: "center", padding: "24px", background: "#100b20f2",
      color: "white", textAlign: "center", font: "700 18px/1.5 system-ui,sans-serif",
    });
    document.body.appendChild(blocker);
  }
  function showResultPopup(title, ranking, settings = {}) {
    if (document.querySelector(".gamehub-result-shade")) return;
    const shade = document.createElement("div");
    shade.className = "gamehub-result-shade";
    const card = document.createElement("section");
    card.className = "gamehub-result-card";
    card.style.position = "relative";
    const close = document.createElement("button");
    close.className = "gamehub-result-close";
    close.type = "button";
    close.setAttribute("aria-label", "Close winner popup");
    close.textContent = "×";
    close.addEventListener("click", () => shade.remove());
    const heading = document.createElement("h2");
    heading.textContent = title;
    const ranks = document.createElement("div");
    ranks.className = "match-ranking";
    ranking.forEach((line) => {
      const row = document.createElement("div");
      row.textContent = line;
      ranks.appendChild(row);
    });
    const again = document.createElement("button");
    again.className = "gamehub-play-again";
    again.type = "button";
    again.textContent = "Play Again";
    again.addEventListener("click", () => {
      sessionStorage.setItem("gameHubReplayGame", currentGame);
      sessionStorage.setItem("gameHubReplaySettings", JSON.stringify(settings || {}));
      location.href = location.pathname;
    });
    card.append(close, heading, ranks, again);
    shade.appendChild(card);
    document.body.appendChild(shade);
  }
  window.GameHubMatch = {
    submit(value, label = "Score", higherIsBetter = true, completed) {
      const result = {
        value: Number(value) || 0,
        label,
        higherIsBetter,
        completed: completed ?? !stoppingForOpponent,
      };
      if (localSubmit) localSubmit(result);
      else pending.push(result);
    },
    setForceStop(handler) {
      localStop = handler;
      if (opponentFinished) stopForOpponent();
    },
    forfeit() {
      if (localSubmit) localSubmit({ value: 0, label: "DNF", higherIsBetter: true, completed: false });
    },
  };

  if (!backendReady) {
    panel.textContent = "Live score matches need a Firebase connection.";
  } else {
    onAuthStateChanged(auth, (user) => {
      if (!user) return;
      const mark = user.uid === params.get("from") ? "X" : user.uid === params.get("to") ? "O" : null;
      if (!mark) {
        panel.textContent = "This match belongs to other players.";
        return;
      }
      const roomRef = ref(db, `scoreMatches/${matchId}`);
      const resultRef = ref(db, `scoreMatches/${matchId}/results/${mark}`);
      const presenceRef = ref(db, `scoreMatches/${matchId}/presence/${mark}`);
      let room = null;
      let submitted = false;
      let opponentSeen = false;
      let stopTriggered = false;
      const forceStopGames = new Set(["2048merge", "memorymatch", "numfill", "snakerush", "fourinarow", "wordfill", "bricksbreakerquest", "slidingpuzzlemaster", "woodennumberpuzzle", "woodblock", "onelinepuzzle", "fruitslice", "targethit", "typingfall"]);
      const stopForOpponent = () => {
        if (stopTriggered) return;
        stopTriggered = true;
        stoppingForOpponent = true;
        const stopGame = localStop || window.__gameHubForceStop;
        if (stopGame) stopGame();
        setTimeout(() => {
          if (!submitted) window.GameHubMatch.submit(0, "DNF", true, false);
          stoppingForOpponent = false;
        }, 250);
      };
      const opponent = mark === "X" ? "O" : "X";
      const setupPresence = async () => {
        await onDisconnect(presenceRef).set({ online: false, joinedAt: serverTimestamp(), leftAt: serverTimestamp() });
        await set(presenceRef, { online: true, joinedAt: serverTimestamp() });
      };
      setupPresence().catch((error) => {
        panel.textContent = error.message || "Could not connect to this match.";
      });
      const render = () => {
        if (!room) return;
        const mine = room.results?.[mark];
        const theirs = room.results?.[opponent];
        const opponentPresence = room.presence?.[opponent];
        const meName = room.players?.[mark]?.name || `Player ${mark}`;
        const opponentName = room.players?.[opponent]?.name || `Player ${opponent}`;
        if (opponentPresence?.joinedAt && opponentPresence.online === false && !theirs) {
          panel.replaceChildren();
          const winner = document.createElement("strong");
          winner.textContent = `${meName} wins! · 1st`;
          const left = document.createElement("div");
          left.textContent = `${opponentName} left the match · 2nd`;
          panel.append(winner, left);
          showResultPopup(`${meName} wins! · 1st`, [`2nd · ${opponentName} left the match`], room.settings);
          return;
        }
        panel.innerHTML = "";
        const title = document.createElement("strong");
        title.textContent = "Live friend match";
        panel.appendChild(title);
        const summary = document.createElement("div");
        summary.textContent = mine ? "Your result is in. Waiting for your friend…" : "Play your game, then finish it to submit your result.";
        panel.appendChild(summary);
        const scores = document.createElement("div");
        scores.className = "match-scores";
        for (const [player, result] of [[meName, mine], [opponentName, theirs]]) {
          const cell = document.createElement("span");
          cell.textContent = result
            ? `${player}: ${result.completed === false ? "DNF (stopped)" : `${result.value} ${result.label} · finished`}`
            : `${player}: Playing…`;
          scores.appendChild(cell);
        }
        panel.appendChild(scores);
        if (mine && theirs) {
          const higher = mine.higherIsBetter !== false;
          const tied = mine.completed !== false && theirs.completed !== false && mine.value === theirs.value;
          const playerOneWins = mine.completed !== theirs.completed
            ? mine.completed !== false
            : higher ? mine.value > theirs.value : mine.value < theirs.value;
          const winnerName = tied ? null : playerOneWins ? meName : opponentName;
          const result = document.createElement("div");
          result.className = "match-result";
          result.textContent = tied ? "It's a tie! Both players are 1st." : `${winnerName} wins!`;
          panel.appendChild(result);
          summary.textContent = "Both results are in.";

          const ranked = document.createElement("div");
          ranked.className = "match-ranking";
          const entries = [[meName, mine], [opponentName, theirs]];
          if (!tied) entries.sort((a, b) => {
            if (a[1].completed !== b[1].completed) return a[1].completed === false ? 1 : -1;
            return higher ? b[1].value - a[1].value : a[1].value - b[1].value;
          });
          entries.forEach(([name, score], index) => {
            const line = document.createElement("div");
            line.textContent = `${tied ? "1st (tie)" : index === 0 ? "1st" : "2nd"} — ${name}: ${score.completed === false ? "DNF" : `${score.value} ${score.label}`}`;
            ranked.appendChild(line);
          });
          panel.appendChild(ranked);
          showResultPopup(tied ? "It's a tie!" : `${winnerName} wins!`, [...ranked.children].map((row) => row.textContent), room.settings);
        }
      };
      localSubmit = async (result) => {
        if (submitted) return;
        submitted = true;
        try {
          await set(resultRef, { ...result, submittedAt: serverTimestamp() });
        } catch (error) {
          submitted = false;
          panel.textContent = error.message || "Could not submit your match result.";
        }
      };
      onValue(roomRef, (snapshot) => {
        room = snapshot.val();
        if (!room) panel.textContent = "This score match could not be found.";
        else if (room.game !== currentGame) {
          panel.textContent = `This invite is for ${room.game}. Return to the invited game to play.`;
          blockWrongGame();
        }
        else {
          if (room.status === "playing") startInvitedGame(room.game, room.settings || {});
          if (room.results?.[opponent]) {
            opponentFinished = true;
            if (!room.results?.[mark] && forceStopGames.has(room.game)) stopForOpponent();
          }
          if (room.presence?.[opponent]?.joinedAt) opponentSeen = true;
          if (opponentSeen && room.presence?.[opponent]?.online === false && !room.results?.[opponent]) {
            opponentFinished = true;
            stopForOpponent();
          }
          render();
        }
      }, (error) => { panel.textContent = error.message || "Could not connect to the match."; });
      pending.splice(0).forEach((result) => localSubmit(result));
    });
  }
}
