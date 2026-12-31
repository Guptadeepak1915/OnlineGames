import {
  auth,
  db,
  backendReady,
  onAuthStateChanged,
  ref,
  onValue,
  runTransaction,
  onDisconnect,
  set,
  serverTimestamp,
} from "../../assets/js/firebase-client.js";

const params = new URLSearchParams(location.search);
const matchId = params.get("invite");
const fromUid = params.get("from");
const toUid = params.get("to");
if (!matchId) {
  // Keep the regular computer and same-screen modes available.
} else if (!backendReady || !fromUid || !toUid) {
  document.getElementById("status").textContent = "This live game link is incomplete.";
} else {
  onAuthStateChanged(auth, (user) => {
    if (!user) return;
    const myMark = user.uid === fromUid ? "X" : user.uid === toUid ? "O" : null;
    if (!myMark) {
      document.getElementById("status").textContent = "This match belongs to other players.";
      return;
    }

    const roomRef = ref(db, `matches/${matchId}`);
    const rematchReadyRef = ref(db, `matches/${matchId}/rematchReady/${myMark}`);
    const presenceRef = ref(db, `matches/${matchId}/presence/${myMark}`);
    onDisconnect(presenceRef)
      .set({ online: false, joinedAt: serverTimestamp(), leftAt: serverTimestamp() })
      .then(() => set(presenceRef, { online: true, joinedAt: serverTimestamp() }))
      .catch((error) => { document.getElementById("status").textContent = error.message || "Could not register your match connection."; });
    onValue(roomRef, (snapshot) => {
      const room = snapshot.val();
      if (!room || room.game !== "tictactoe") {
        document.getElementById("status").textContent = "Could not load this match.";
        return;
      }
      G.mode = "online";
      G.state = "play";
      G.onlineMark = myMark;
      G.board = Array.isArray(room.board) ? room.board : Object.values(room.board || {});
      while (G.board.length < 9) G.board.push("");
      G.turn = room.turn === "O" ? "O" : "X";
      const otherMark = myMark === "X" ? "O" : "X";
      if (myMark === "X" && room.status === "finished" && room.rematchReady?.X && room.rematchReady?.O) {
        runTransaction(roomRef, (current) => {
          if (!current || current.status !== "finished" || !current.rematchReady?.X || !current.rematchReady?.O) return;
          return {
            ...current,
            board: Array(9).fill(""),
            turn: "X",
            winner: "",
            status: "playing",
            rematchReady: { X: false, O: false },
          };
        }, { applyLocally: false }).catch((error) => {
          document.getElementById("status").textContent = error.message || "Could not start the rematch.";
        });
      }
      const otherPresence = room.presence?.[otherMark];
      const otherLeft = otherPresence?.joinedAt && otherPresence.online === false && room.status !== "finished";
      G.over = room.status === "finished" || !!otherLeft;
      G.busy = false;
      G.winLine = winningLine(G.board);
      if (room.status === "playing") document.querySelector(".ttt-match-result-shade")?.remove();
      hideOverlays();
      updateAll();
      if (otherLeft) {
        const winnerName = room.playerNames?.[myMark] || "You";
        const secondName = room.playerNames?.[otherMark] || "Your friend";
        setStatus(`${winnerName} wins — 1st. ${secondName} left — 2nd.`);
        hideNext();
        showOnlineMatchEnd(`${winnerName} wins!`, [`1st · ${winnerName}`, `2nd · ${secondName} left the match`], () => { location.href = "../friends.html?game=tictactoe"; });
      } else if (G.over) {
        const winner = room.winner;
        if (winner === "D") {
          setStatus("Draw! Both players tied for 1st.");
          showOnlineMatchEnd("It's a tie!", ["Both players · 1st"], requestRematch);
        }
        else {
          const winnerName = room.playerNames?.[winner] || (winner === myMark ? "You" : "Your friend");
          const secondName = room.playerNames?.[winner === "X" ? "O" : "X"] || (winner === myMark ? "Your friend" : "You");
          setStatus(`${winnerName} wins — 1st. ${secondName} — 2nd.`);
        }
        hideNext();
        if (winner !== "D") {
          const winningName = room.playerNames?.[winner] || (winner === myMark ? "You" : "Your friend");
          const secondName = room.playerNames?.[winner === "X" ? "O" : "X"] || "Your friend";
          showOnlineMatchEnd(`${winningName} wins!`, [`1st · ${winningName}`, `2nd · ${secondName}`], requestRematch);
        }
      }
    }, (error) => {
      document.getElementById("status").textContent = error.message || "Could not connect to this match.";
    });

    window.onlineCellClick = async (index) => {
      if (G.busy || G.state !== "play" || G.over || G.turn !== myMark || G.board[index]) return;
      G.busy = true;
      updateAll();
      try {
        await runTransaction(roomRef, (room) => {
          if (!room || room.status !== "playing" || room.turn !== myMark || room.board?.[index]) return;
          const board = Array.isArray(room.board) ? [...room.board] : Object.values(room.board || {});
          if (board.length !== 9) return;
          board[index] = myMark;
          const line = winningLine(board);
          const draw = !line && board.every(Boolean);
          return {
            ...room,
            board,
            turn: myMark === "X" ? "O" : "X",
            status: line || draw ? "finished" : "playing",
            winner: line ? myMark : draw ? "D" : "",
          };
        }, { applyLocally: false });
      } catch (error) {
        document.getElementById("status").textContent = error.message || "Move could not be sent.";
      } finally {
        G.busy = false;
        updateAll();
      }
    };

    async function requestRematch(button) {
      button.disabled = true;
      button.textContent = "Waiting for your friend…";
      try {
        await set(rematchReadyRef, true);
      } catch (error) {
        button.disabled = false;
        button.textContent = "Play Again";
        document.getElementById("status").textContent = error.message || "Could not request a rematch.";
      }
    }
  });
}

function showOnlineMatchEnd(title, lines, onAgain) {
  if (document.querySelector(".ttt-match-result-shade")) return;
  const style = document.createElement("style");
  style.textContent = ".ttt-match-result-shade{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:20px;background:#080511bb;backdrop-filter:blur(5px)}.ttt-match-result-card{width:min(420px,100%);padding:24px;border:1px solid #7664d8;border-radius:22px;background:#171132;color:#f5f2ff;box-shadow:0 22px 70px #000b;text-align:center;font:600 17px/1.5 system-ui,sans-serif}.ttt-match-result-card h2{margin:0 0 12px;color:#ffd23f;font-size:clamp(25px,7vw,36px)}.ttt-match-result-card button{margin-top:18px;padding:12px 24px;border:0;border-radius:12px;background:#3df2e0;color:#111;font:800 16px system-ui,sans-serif;cursor:pointer}";
  document.head.appendChild(style);
  const shade = document.createElement("div");
  shade.className = "ttt-match-result-shade";
  const card = document.createElement("section");
  card.className = "ttt-match-result-card";
  const heading = document.createElement("h2");
  heading.textContent = title;
  card.appendChild(heading);
  const close = document.createElement("button");
  close.type = "button";
  close.setAttribute("aria-label", "Close winner popup");
  close.textContent = "×";
  close.style.cssText = "position:absolute;top:8px;right:10px;width:38px;height:38px;border:0;border-radius:50%;background:#ffffff12;color:#fff;font:28px/1 system-ui,sans-serif;cursor:pointer";
  close.style.marginTop = "0";
  card.style.position = "relative";
  close.addEventListener("click", () => shade.remove());
  card.appendChild(close);
  lines.forEach((line) => {
    const row = document.createElement("div");
    row.textContent = line;
    card.appendChild(row);
  });
  const again = document.createElement("button");
  again.type = "button";
  again.textContent = "Play Again";
  again.addEventListener("click", () => onAgain?.(again));
  card.appendChild(again);
  shade.appendChild(card);
  document.body.appendChild(shade);
}

function winningLine(board) {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  return lines.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]) || null;
}
