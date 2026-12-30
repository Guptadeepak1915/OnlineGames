import {
  auth,
  db,
  backendReady,
  onAuthStateChanged,
  signInAnonymously,
  ref,
  get,
  set,
  onValue,
  onDisconnect,
  serverTimestamp,
} from "./firebase-client.js";

if (!backendReady) {
  document.documentElement.dataset.socialStatus = "setup-required";
  document.dispatchEvent(new CustomEvent("gamehub:social-status", { detail: { ready: false } }));
} else {
  onAuthStateChanged(auth, async (user) => {
    try {
      if (!user) {
        await signInAnonymously(auth);
        return;
      }

      const profileRef = ref(db, `profiles/${user.uid}`);
      const profileSnap = await get(profileRef);
      let profile = profileSnap.val();
      if (!profile) {
        profile = {
          displayName: `Player-${user.uid.slice(0, 4).toUpperCase()}`,
          updatedAt: serverTimestamp(),
        };
        await set(profileRef, profile);
      }

      const sessionKey = sessionStorage.getItem("gamehub-session") || crypto.randomUUID();
      sessionStorage.setItem("gamehub-session", sessionKey);
      const sessionRef = ref(db, `presence/${user.uid}/${sessionKey}`);
      onValue(ref(db, ".info/connected"), async (snapshot) => {
        if (snapshot.val() !== true) return;
        await onDisconnect(sessionRef).remove();
        await set(sessionRef, {
          page: location.pathname,
          lastSeen: serverTimestamp(),
        });
      });

      document.documentElement.dataset.socialStatus = "ready";
      document.dispatchEvent(
        new CustomEvent("gamehub:social-status", {
          detail: { ready: true, uid: user.uid, displayName: profile.displayName },
        }),
      );
    } catch (error) {
      document.documentElement.dataset.socialStatus = "error";
      document.dispatchEvent(
        new CustomEvent("gamehub:social-status", {
          detail: { ready: false, error: error.message },
        }),
      );
    }
  });
}
