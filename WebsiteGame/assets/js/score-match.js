import {
  auth,
  db,
  backendReady,
  onAuthStateChanged,
  ref,
  onValue,
  set,
  serverTimestamp,
} from "./firebase-client.js";

const params = new URLSearchParams(location.search);
const matchId = params.get("match");
if (matchId) {
  const pending = [];
  const panel = document.createElement("aside");
  panel.className = "gamehub-match-panel";
  panel.setAttribute("aria-live", "polite");
  panel.textContent = "Connecting to your live score match…";
  document.body.appendChild(panel);
  const style = document.createElement("style");
  style.textContent = `.gamehub-match-panel{position:fixed;z-index:99999;right:12px;bottom:12px;width:min(350px,calc(100vw - 24px));padding:14px 16px;border:1px solid #6659a5;border-radius:16px;background:#171132;color:#f5f2ff;box-shadow:0 12px 36px #0008;font:700 14px/1.45 system-ui,sans-serif}.gamehub-match-panel strong{display:block;margin-bottom:4px;color:#3df2e0;font-size:16px}.gamehub-match-panel .match-scores{display:flex;gap:12px;margin-top:8px}.gamehub-match-panel .match-scores span{flex:1;padding:8px;border-radius:9px;background:#0e0a20;text-align:center}.gamehub-match-panel .match-result{margin-top:8px;color:#ffd23f;font-size:18px}.gamehub-match-panel .match-ranking{display:grid;gap:4px;margin-top:8px;padding-top:8px;border-top:1px solid #3a2d7a}`;
  document.head.appendChild(style);
  window.GameHubMatch = {
    submit(value, label = "Score", higherIsBetter = true) {
      const result = { value: Number(value) || 0, label, higherIsBetter };
      if (window.__gameHubSubmit) window.__gameHubSubmit(result);
      else pending.push(result);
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
      let room = null;
      let submitted = false;
      const render = () => {
        if (!room) return;
        const opponent = mark === "X" ? "O" : "X";
        const mine = room.results?.[mark];
        const theirs = room.results?.[opponent];
        const meName = room.players?.[mark]?.name || `Player ${mark}`;
        const opponentName = room.players?.[opponent]?.name || `Player ${opponent}`;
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
          cell.textContent = result ? `${player}: ${result.value} ${result.label} · finished` : `${player}: Playing…`;
          scores.appendChild(cell);
        }
        panel.appendChild(scores);
        if (mine && theirs) {
          const higher = mine.higherIsBetter !== false;
          const tied = mine.value === theirs.value;
          const winnerName = tied ? null : (higher ? mine.value > theirs.value : mine.value < theirs.value) ? meName : opponentName;
          const result = document.createElement("div");
          result.className = "match-result";
          result.textContent = tied ? "It's a tie! Both players are 1st." : `${winnerName} wins!`;
          panel.appendChild(result);
          summary.textContent = "Both results are in.";

          const ranked = document.createElement("div");
          ranked.className = "match-ranking";
          const entries = [[meName, mine], [opponentName, theirs]];
          if (!tied) entries.sort((a, b) => higher ? b[1].value - a[1].value : a[1].value - b[1].value);
          entries.forEach(([name, score], index) => {
            const line = document.createElement("div");
            line.textContent = `${tied ? "1st (tie)" : index === 0 ? "1st" : "2nd"} — ${name}: ${score.value} ${score.label}`;
            ranked.appendChild(line);
          });
          panel.appendChild(ranked);
        }
      };
      const submit = async (result) => {
        if (submitted) return;
        submitted = true;
        try {
          await set(resultRef, { ...result, submittedAt: serverTimestamp() });
        } catch (error) {
          submitted = false;
          panel.textContent = error.message || "Could not submit your match result.";
        }
      };
      window.__gameHubSubmit = submit;
      onValue(roomRef, (snapshot) => {
        room = snapshot.val();
        if (!room) panel.textContent = "This score match could not be found.";
        else render();
      }, (error) => { panel.textContent = error.message || "Could not connect to the match."; });
      pending.splice(0).forEach((result) => submit(result));
    });
  }
}
