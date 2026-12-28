// ============================================================
// Cloud sync with Supabase
// - Login screen (email + password).
// - After login: load the data from Supabase (table user_data), then show the table.
// - Every change is saved in this browser AND in Supabase.
// - Coming back to the tab loads the newest data from Supabase.
// Uses: window.APP_CONFIG (config.js) and window.supabase (supabase-js from CDN).
// ============================================================

const SYNCED_KEY  = "monthly-tasks-synced-user";        // this browser already loaded this user's cloud data
const PENDING_KEY = "monthly-tasks-pending-save";       // a change here did not reach the cloud yet
const BACKUP_KEY  = "monthly-tasks-backup-before-cloud"; // this browser's data from before the first cloud load

let sb = null;              // the Supabase client
let cloudUser = null;       // the logged-in user
let cloudReady = false;     // true after the cloud data was loaded (saving to the cloud is allowed)
let opening = false;        // openApp() is running
let saveTimer = null;
let lastCloudUpdate = 0;    // time of the newest data we know from the cloud

// ---- Small helpers ----
function setSyncStatus(text, state) {
  const el = document.getElementById("sync-status");
  el.textContent = text;
  el.dataset.state = state;
}

// Which screen is visible: "loading", "auth" (login) or "app" (the table).
function showScreen(name) {
  document.body.classList.toggle("is-loading", name === "loading");
  document.body.classList.toggle("signed-out", name === "auth");
}

function hasPendingSave() { return localStorage.getItem(PENDING_KEY) === "1"; }
function setPendingSave(on) {
  if (on) localStorage.setItem(PENDING_KEY, "1");
  else localStorage.removeItem(PENDING_KEY);
}
function syncedBefore() { return cloudUser && localStorage.getItem(SYNCED_KEY) === cloudUser.id; }

// Does this data have any ✓ / ✗ marks? (Example tasks alone don't count.)
function hasOwnMarks(d) {
  const weeks = Object.values(d.weeks || {});
  const months = Object.values(d.months || {});
  return [...weeks, ...months].some(part => part.marks && Object.keys(part.marks).length > 0);
}

// Supabase error messages, in simple Hebrew.
function authErrorText(error) {
  const msg = (error && error.message) || "";
  if (/invalid login credentials/i.test(msg)) return "האימייל או הסיסמה לא נכונים.";
  if (/email not confirmed/i.test(msg)) return "צריך קודם לאשר את המייל: לחץ על הקישור במייל שקיבלת.";
  if (/already registered/i.test(msg)) return "כבר יש חשבון עם האימייל הזה. לחץ \"התחבר\".";
  if (/password should be at least/i.test(msg)) return "הסיסמה צריכה להיות לפחות 6 תווים.";
  if (/signups not allowed|signup is disabled/i.test(msg)) return "ההרשמה סגורה. אפשר רק להתחבר.";
  if (/rate limit|too many/i.test(msg)) return "יותר מדי ניסיונות. נסה שוב בעוד כמה דקות.";
  if (/fetch|network/i.test(msg)) return "אין חיבור לאינטרנט. נסה שוב.";
  return "משהו השתבש: " + msg;
}

function setAuthMessage(text, isError) {
  const el = document.getElementById("auth-message");
  el.textContent = text;
  el.classList.toggle("error", !!isError);
}

// ---- Reading and writing the cloud ----
async function fetchCloud() {
  const { data: row, error } = await sb
    .from("user_data")
    .select("data, updated_at")
    .eq("user_id", cloudUser.id)
    .maybeSingle();
  if (error) throw error;
  return row;   // null = no data in the cloud yet
}

async function pushCloud() {
  const updatedAt = new Date().toISOString();
  const { error } = await sb
    .from("user_data")
    .upsert({ user_id: cloudUser.id, data, updated_at: updatedAt });
  if (error) throw error;
  lastCloudUpdate = Date.parse(updatedAt);
}

// Puts cloud data on screen (and in this browser).
function useCloudData(row) {
  data = normalizeData(row.data);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  lastCloudUpdate = Date.parse(row.updated_at);
}

// Called by saveData() in script.js after every change.
function scheduleCloudSave() {
  if (!cloudUser) return;
  setPendingSave(true);
  if (!cloudReady) {
    setSyncStatus("נשמר במכשיר. יעלה לענן כשיהיה חיבור", "offline");
    return;
  }
  setSyncStatus("שומר…", "saving");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 500);   // many quick clicks = one save
}

async function saveNow() {
  saveTimer = null;
  try {
    await pushCloud();
    setPendingSave(false);
    setSyncStatus("נשמר בענן", "ok");
  } catch (e) {
    setSyncStatus("לא נשמר בענן. ינסה שוב בשינוי הבא", "error");
  }
}

// ---- Opening the app after login ----
async function openApp(user) {
  if (opening || cloudReady) return;
  opening = true;
  cloudUser = user;
  document.getElementById("user-email").textContent = user.email;
  showScreen("loading");

  try {
    const row = await fetchCloud();
    if (!row) {
      // First time ever: this browser's data goes up to the cloud.
      await pushCloud();
      setPendingSave(false);
    } else if (syncedBefore() && hasPendingSave()) {
      // This browser has a change that did not reach the cloud yet: it is the newest.
      await pushCloud();
      setPendingSave(false);
    } else if (!syncedBefore() && hasOwnMarks(data) &&
               JSON.stringify(normalizeData(row.data).weeks) !== JSON.stringify(data.weeks)) {
      // First login in this browser, and both here and in the cloud there is data: ask.
      const keepThisDevice = await askToConfirm(
        "בענן כבר שמורים נתונים, ובמכשיר הזה יש סימונים אחרים. איזה נתונים לשמור? " +
        "הנתונים שלא תבחר יישמרו בצד כגיבוי בדפדפן הזה.",
        { ok: "של המכשיר הזה", cancel: "של הענן", danger: false });
      localStorage.setItem(BACKUP_KEY, keepThisDevice
        ? JSON.stringify(row.data)
        : localStorage.getItem(STORAGE_KEY));
      if (keepThisDevice) await pushCloud();
      else useCloudData(row);
      setPendingSave(false);
    } else {
      // The cloud wins. Keep this browser's old data once, as a backup.
      if (!syncedBefore() && !localStorage.getItem(BACKUP_KEY)) {
        const local = localStorage.getItem(STORAGE_KEY);
        if (local) localStorage.setItem(BACKUP_KEY, local);
      }
      useCloudData(row);
      setPendingSave(false);
    }
    localStorage.setItem(SYNCED_KEY, user.id);
    cloudReady = true;
    setSyncStatus("נשמר בענן", "ok");
  } catch (e) {
    // No connection: work in this browser for now, try the cloud again later.
    setSyncStatus("אין חיבור לענן. נשמר במכשיר בלבד", "offline");
  }

  opening = false;
  showScreen("app");
  render();
  scrollToToday();
}

// Coming back to the tab, or the internet came back: get in sync with the cloud.
async function refreshFromCloud() {
  if (!cloudUser || opening || saveTimer) return;
  if (!cloudReady) {               // the first load failed: try it again
    cloudReady = false;
    return openApp(cloudUser);
  }
  try {
    if (hasPendingSave()) {        // a change here did not reach the cloud: send it
      await saveNow();
      return;
    }
    const row = await fetchCloud();
    if (row && Date.parse(row.updated_at) > lastCloudUpdate) {
      useCloudData(row);           // another device saved something newer
      render();
    }
    setSyncStatus("נשמר בענן", "ok");
  } catch (e) {
    setSyncStatus("אין חיבור לענן. נשמר במכשיר בלבד", "offline");
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") refreshFromCloud();
});
window.addEventListener("online", refreshFromCloud);

// ---- Login screen ----
function authFields() {
  return {
    email: document.getElementById("auth-email").value.trim(),
    password: document.getElementById("auth-password").value
  };
}

function setAuthBusy(busy) {
  for (const id of ["auth-login", "auth-signup"]) document.getElementById(id).disabled = busy;
}

// "התחבר"
document.getElementById("auth-form").addEventListener("submit", async event => {
  event.preventDefault();
  const { email, password } = authFields();
  setAuthBusy(true);
  setAuthMessage("מתחבר…");
  const { data: result, error } = await sb.auth.signInWithPassword({ email, password });
  setAuthBusy(false);
  if (error) return setAuthMessage(authErrorText(error), true);
  setAuthMessage("");
  document.getElementById("auth-password").value = "";
  openApp(result.user);
});

// "הרשמה"
document.getElementById("auth-signup").addEventListener("click", async () => {
  const { email, password } = authFields();
  if (!email || !password) return setAuthMessage("כתוב אימייל וסיסמה, ואז לחץ \"הרשמה\".", true);
  setAuthBusy(true);
  setAuthMessage("נרשם…");
  const { data: result, error } = await sb.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: location.href.split("#")[0] }
  });
  setAuthBusy(false);
  if (error) return setAuthMessage(authErrorText(error), true);
  if (result.session) {             // email confirmation is off: logged in right away
    document.getElementById("auth-password").value = "";
    return openApp(result.user);
  }
  setAuthMessage(`שלחנו מייל אישור ל-${email}. לחץ על הקישור במייל, ואז חזור לכאן ולחץ "התחבר".`);
});

// "התנתק"
document.getElementById("sign-out").addEventListener("click", async () => {
  if (saveTimer) { clearTimeout(saveTimer); await saveNow(); }   // don't lose the last change
  await sb.auth.signOut();
});

// ---- Start ----
async function start() {
  const config = window.APP_CONFIG;
  if (!window.supabase || !config) {
    // The Supabase library did not load (no internet?): work in this browser only.
    document.body.classList.add("no-cloud");
    setSyncStatus("אין חיבור לענן. נשמר במכשיר בלבד", "offline");
    showScreen("app");
    render();
    scrollToToday();
    return;
  }

  sb = window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey);
  showScreen("loading");

  const { data: { session } } = await sb.auth.getSession();
  if (session) openApp(session.user);
  else showScreen("auth");

  sb.auth.onAuthStateChange((event, session) => {
    // setTimeout: Supabase asks not to call it again from inside this callback.
    if (event === "SIGNED_IN" && session) setTimeout(() => openApp(session.user), 0);
    if (event === "SIGNED_OUT") {
      cloudReady = false;
      cloudUser = null;
      setSyncStatus("", "");
      showScreen("auth");
      setAuthMessage("התנתקת. הנתונים שמורים בענן.");
    }
  });
}

start();
