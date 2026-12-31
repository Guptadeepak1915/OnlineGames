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
      const otherPresence = room.presence?.[otherMark];
      const otherLeft = otherPresence?.joinedAt && otherPresence.online === false && room.status !== "finished";
      G.over = room.status === "finished" || !!otherLeft;
      G.busy = false;
      G.winLine = winningLine(G.board);
      hideOverlays();
      updateAll();
      if (otherLeft) {
        const winnerName = room.playerNames?.[myMark] || "You";
        const secondName = room.playerNames?.[otherMark] || "Your friend";
        setStatus(`${winnerName} wins — 1st. ${secondName} left — 2nd.`);
        hideNext();
      } else if (G.over) {
        const winner = room.winner;
        if (winner === "D") setStatus("Draw! Both players tied for 1st.");
        else {
          const winnerName = room.playerNames?.[winner] || (winner === myMark ? "You" : "Your friend");
          const secondName = room.playerNames?.[winner === "X" ? "O" : "X"] || (winner === myMark ? "Your friend" : "You");
          setStatus(`${winnerName} wins — 1st. ${secondName} — 2nd.`);
        }
        hideNext();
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
  });
}

function winningLine(board) {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  return lines.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]) || null;
}
