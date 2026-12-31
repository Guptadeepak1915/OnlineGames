import {
  auth,
  db,
  backendReady,
  onAuthStateChanged,
  ref,
  get,
  set,
  update,
  push,
  remove,
  onValue,
  serverTimestamp,
} from "./firebase-client.js";

const notice = document.getElementById("notice");
const nameDialog = document.getElementById("nameDialog");
const nameInput = document.getElementById("nameInput");
const nameError = document.getElementById("nameError");
const gameSelect = document.getElementById("gameSelect");
const inviteSettingsWrap = document.getElementById("inviteSettingsWrap");
const inviteSetting = document.getElementById("inviteSetting");
const state = { uid: null, profiles: {}, presence: {}, friends: {}, requests: {}, invites: {} };

function tell(message, error = false) {
  notice.textContent = message;
  notice.classList.toggle("error", error);
}

function button(label, action, className = "social-button") {
  const el = document.createElement("button");
  el.type = "button";
  el.className = className;
  el.textContent = label;
  el.addEventListener("click", async () => {
    try {
      await action();
    } catch (error) {
      const permissionDenied = error.code === "PERMISSION_DENIED" || /permission denied/i.test(error.message || "");
      tell(
        permissionDenied
          ? "Firebase blocked this action. Deploy the latest database rules to enable online matches."
          : error.message || "That action could not be completed.",
        true,
      );
    }
  });
  return el;
}

function addEmpty(container, message) {
  const p = document.createElement("p");
  p.className = "empty-state";
  p.textContent = message;
  container.replaceChildren(p);
}

function playerRow(profile, subtitle, actions = []) {
  const row = document.createElement("div");
  row.className = "player-row";
  const main = document.createElement("div");
  main.className = "player-main";
  const avatar = document.createElement("span");
  avatar.className = "avatar";
  avatar.textContent = (profile.displayName || "P").trim().slice(0, 1).toUpperCase();
  const copy = document.createElement("div");
  copy.className = "player-copy";
  const name = document.createElement("div");
  name.className = "player-name";
  name.textContent = profile.displayName || "GameHub player";
  const status = document.createElement("div");
  status.className = "player-status";
  status.textContent = subtitle;
  copy.append(name, status);
  main.append(avatar, copy);
  row.appendChild(main);
  if (actions.length) {
    const actionBox = document.createElement("div");
    actionBox.className = "row-actions";
    actions.forEach((item) => actionBox.appendChild(item));
    row.appendChild(actionBox);
  }
  return row;
}

function selectedGame() {
  const game = GAMES.find((item) => item.folder.replaceAll("/", "") === gameSelect.value);
  return game || GAMES[0];
}

function renderInviteSettings() {
  const gameId = gameSelect.value;
  inviteSettingsWrap.hidden = false;
  inviteSetting.replaceChildren();
  const optionSets = {
    slidingpuzzlemaster: { label: "Board size", values: [[3, "3 × 3 · Easy"], [4, "4 × 4 · Medium"], [5, "5 × 5 · Hard"]], key: "boardSize" },
    woodennumberpuzzle: { label: "Board size", values: [[3, "3 × 3 · Easy"], [4, "4 × 4 · Medium"], [5, "5 × 5 · Hard"]], key: "boardSize" },
    sudoku: { label: "Difficulty", values: [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]], key: "difficulty" },
    fourinarow: { label: "Difficulty", values: [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]], key: "difficulty" },
  };
  const config = optionSets[gameId];
  if (!config) {
    inviteSettingsWrap.hidden = true;
    return null;
  }
  inviteSettingsWrap.querySelector("label").textContent = config.label;
  for (const [value, label] of config.values) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    inviteSetting.appendChild(option);
  }
  return config;
}

function selectedMatchSettings() {
  if (inviteSettingsWrap.hidden) return null;
  const key = ["slidingpuzzlemaster", "woodennumberpuzzle"].includes(gameSelect.value) ? "boardSize" : "difficulty";
  return { [key]: key === "boardSize" ? Number(inviteSetting.value) : inviteSetting.value };
}

async function sendRequest(uid) {
  if (uid === state.uid) return;
  const current = await get(ref(db, `friends/${state.uid}/${uid}`));
  if (current.exists()) return tell("You are already friends with this player.");
  const path = `friendRequests/${uid}/${state.uid}`;
  const existing = await get(ref(db, path));
  if (existing.exists()) return tell("Your friend request is still pending.");
  await set(ref(db, path), {
    fromUid: state.uid,
    fromName: state.profiles[state.uid]?.displayName || "GameHub player",
    createdAt: serverTimestamp(),
  });
  tell("Friend request sent.");
}

async function acceptRequest(fromUid) {
  await update(ref(db), {
    [`friends/${state.uid}/${fromUid}`]: true,
    [`friends/${fromUid}/${state.uid}`]: true,
    [`friendRequests/${state.uid}/${fromUid}`]: null,
  });
  tell("Friend request accepted.");
}

async function sendInvite(uid) {
  const game = selectedGame();
  const settings = selectedMatchSettings();
  const inviteRef = push(ref(db, `invites/${uid}`));
  const gameId = game.folder.replaceAll("/", "");
  if (gameId === "tictactoe") {
    await set(ref(db, `matches/${inviteRef.key}`), {
      game: "tictactoe",
      status: "waiting",
      players: { X: state.uid, O: uid },
      playerNames: {
        X: state.profiles[state.uid]?.displayName || "Player 1",
        O: state.profiles[uid]?.displayName || "Player 2",
      },
      board: Array(9).fill(""),
      turn: "X",
      winner: "",
      rematchReady: { X: false, O: false },
      createdAt: serverTimestamp(),
    });
  } else {
    await set(ref(db, `scoreMatches/${inviteRef.key}`), {
      game: gameId,
      status: "waiting",
      players: {
        X: { uid: state.uid, name: state.profiles[state.uid]?.displayName || "Player 1" },
        O: { uid, name: state.profiles[uid]?.displayName || "Player 2" },
      },
      results: {},
      settings,
      createdAt: serverTimestamp(),
    });
  }
  await set(inviteRef, {
    fromUid: state.uid,
    fromName: state.profiles[state.uid]?.displayName || "GameHub player",
    game: game.folder.replaceAll("/", ""),
    settings,
    status: "pending",
    createdAt: serverTimestamp(),
  });
  onValue(inviteRef, (snap) => {
    if (snap.val()?.status === "accepted") {
      const route = gameId === "tictactoe" ? "invite" : "match";
      location.href = `${game.folder}?${route}=${encodeURIComponent(inviteRef.key)}&from=${encodeURIComponent(state.uid)}&to=${encodeURIComponent(uid)}`;
    }
  });
  tell(`Game invite sent to ${state.profiles[uid]?.displayName || "player"}.`);
}

async function acceptInvite(id, invite) {
  const game = GAMES.find((item) => item.folder.replaceAll("/", "") === invite.game);
  if (!game) return tell("That game is no longer available.", true);
  if (invite.game === "tictactoe") {
    await update(ref(db, `matches/${id}`), { status: "playing" });
    await update(ref(db, `invites/${state.uid}/${id}`), { status: "accepted" });
    location.href = `${game.folder}?invite=${encodeURIComponent(id)}&from=${encodeURIComponent(invite.fromUid)}&to=${encodeURIComponent(state.uid)}`;
    return;
  }
  await set(ref(db, `scoreMatches/${id}/status`), "playing");
  await update(ref(db, `invites/${state.uid}/${id}`), { status: "accepted" });
  location.href = `${game.folder}?match=${encodeURIComponent(id)}&from=${encodeURIComponent(invite.fromUid)}&to=${encodeURIComponent(state.uid)}`;
}

function render() {
  if (!state.uid) return;
  const me = state.profiles[state.uid];
  document.getElementById("myName").textContent = me?.displayName || "GameHub player";
  const online = new Set(Object.keys(state.presence || {}).filter((uid) => Object.keys(state.presence[uid] || {}).length));
  online.delete(state.uid);
  const onlineProfiles = [...online].map((uid) => ({ ...state.profiles[uid], uid })).filter((profile) => profile.displayName);
  document.getElementById("onlineCount").textContent = onlineProfiles.length;
  const playersList = document.getElementById("playersList");
  if (!onlineProfiles.length) addEmpty(playersList, "No other players online right now. Invite a friend to join.");
  else {
    playersList.replaceChildren();
    onlineProfiles.sort((a, b) => a.displayName.localeCompare(b.displayName)).forEach((profile) => {
      const isFriend = !!state.friends[profile.uid];
      const actions = [
        button(isFriend ? "Invite" : "Add friend", () => (isFriend ? sendInvite(profile.uid) : sendRequest(profile.uid))),
      ];
      playersList.appendChild(playerRow(profile, isFriend ? "Online · Friend" : "Online now", actions));
    });
  }

  const friends = Object.keys(state.friends || {}).map((uid) => ({ ...state.profiles[uid], uid })).filter((profile) => profile.displayName);
  document.getElementById("friendCount").textContent = friends.length;
  const friendsList = document.getElementById("friendsList");
  if (!friends.length) addEmpty(friendsList, "Your friends will show here.");
  else {
    friendsList.replaceChildren();
    friends.sort((a, b) => a.displayName.localeCompare(b.displayName)).forEach((profile) => {
      const isOnline = Object.keys(state.presence[profile.uid] || {}).length > 0;
      friendsList.appendChild(playerRow(profile, isOnline ? "Online now" : "Offline", [button("Invite", () => sendInvite(profile.uid))]));
    });
  }

  const requestEntries = Object.entries(state.requests || {});
  document.getElementById("requestCount").textContent = requestEntries.length;
  const requestsList = document.getElementById("requestsList");
  if (!requestEntries.length) addEmpty(requestsList, "No pending requests.");
  else {
    requestsList.replaceChildren();
    requestEntries.forEach(([uid, request]) => {
      const profile = state.profiles[uid] || { uid, displayName: request.fromName };
      requestsList.appendChild(playerRow(profile, "Wants to be your friend", [button("Accept", () => acceptRequest(uid)), button("Ignore", () => remove(ref(db, `friendRequests/${state.uid}/${uid}`)), "social-button secondary")]));
    });
  }

  const inviteEntries = Object.entries(state.invites || {}).filter(([, invite]) => invite.status === "pending");
  document.getElementById("inviteCount").textContent = inviteEntries.length;
  const invitesList = document.getElementById("invitesList");
  if (!inviteEntries.length) addEmpty(invitesList, "No new invites.");
  else {
    invitesList.replaceChildren();
    inviteEntries.forEach(([id, invite]) => {
      const profile = state.profiles[invite.fromUid] || { displayName: invite.fromName };
      const game = GAMES.find((item) => item.folder.replaceAll("/", "") === invite.game);
      const settingsLabel = invite.settings?.boardSize
        ? `${invite.settings.boardSize} × ${invite.settings.boardSize}`
        : invite.settings?.difficulty
          ? invite.settings.difficulty[0].toUpperCase() + invite.settings.difficulty.slice(1)
          : "";
      const inviteLabel = `Invited you to ${game?.name || "a game"}${settingsLabel ? ` · ${settingsLabel}` : ""}`;
      invitesList.appendChild(playerRow(profile, inviteLabel, [button("Accept", () => acceptInvite(id, invite)), button("Ignore", () => update(ref(db, `invites/${state.uid}/${id}`), { status: "declined" }), "social-button secondary")]));
    });
  }
}

GAMES.forEach((game) => {
  const option = document.createElement("option");
  option.value = game.folder.replaceAll("/", "");
  option.textContent = game.name;
  gameSelect.appendChild(option);
});
gameSelect.addEventListener("change", renderInviteSettings);
const requestedGame = new URLSearchParams(location.search).get("game");
if (GAMES.some((game) => game.folder.replaceAll("/", "") === requestedGame)) {
  gameSelect.value = requestedGame;
}
renderInviteSettings();

if (!backendReady) {
  tell("Firebase is not connected yet. Add the web app config and deploy the rules from the backend folder to turn on live players.", true);
} else {
  onAuthStateChanged(auth, (user) => {
    if (!user) return;
    state.uid = user.uid;
    tell("Connected. Looking for players…");
    onValue(ref(db, "profiles"), (snap) => { state.profiles = snap.val() || {}; render(); });
    onValue(ref(db, "presence"), (snap) => { state.presence = snap.val() || {}; render(); });
    onValue(ref(db, `friends/${user.uid}`), (snap) => { state.friends = snap.val() || {}; render(); });
    onValue(ref(db, `friendRequests/${user.uid}`), (snap) => { state.requests = snap.val() || {}; render(); });
    onValue(ref(db, `invites/${user.uid}`), (snap) => { state.invites = snap.val() || {}; render(); });
    tell("You're connected to GameHub.");
  });
}

document.getElementById("renameBtn").addEventListener("click", () => {
  nameInput.value = state.profiles[state.uid]?.displayName || "";
  nameError.textContent = "";
  nameDialog.showModal();
  nameInput.focus();
});
document.getElementById("nameForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const displayName = nameInput.value.trim();
  if (displayName.length < 2 || displayName.length > 24) {
    nameError.textContent = "Use 2 to 24 characters.";
    return;
  }
  if (!state.uid || !backendReady) return;
  try {
    await update(ref(db, `profiles/${state.uid}`), { displayName, updatedAt: serverTimestamp() });
    nameDialog.close();
  } catch (error) {
    nameError.textContent = error.message;
  }
});
