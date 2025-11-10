// ---------------- Firebase Init ----------------
const firebaseConfig = {
  apiKey: "AIzaSyCEdEkCZ7B-rWWa4Cpoyt0cJvhbMf4cVfs",
  authDomain: "auction-app-8da3c.firebaseapp.com",
  databaseURL: "https://auction-app-8da3c-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "auction-app-8da3c",
  storageBucket: "auction-app-8da3c.appspot.com",
  messagingSenderId: "706577505619",
  appId: "1:58b539edd79adc52ba95a6",
  measurementId: "G-3WP88NW550"
};
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();

// ---------------- DOM Elements ----------------
const roleTiles = document.querySelectorAll(".role-tile");
const selectedRoleInput = document.getElementById("selectedRole");
const tabLogin = document.querySelector('[data-mode="login"]');
const tabSignup = document.querySelector('[data-mode="signup"]');
const authForm = document.getElementById("authForm");
const submitBtn = document.getElementById("submitBtn");
const altAction = document.getElementById("altAction");
const toastEl = document.getElementById("toast");
const togglePwd = document.getElementById("togglePwd");
const passwordInput = document.getElementById("password");
const nameRow = document.getElementById("nameRow");
const nameInput = document.getElementById("name");

let mode = "login";
let selectedRole = "tourist";

// ---------------- Helper ----------------
function showToast(msg, ms = 3000) {
  toastEl.textContent = msg;
  toastEl.style.display = "block";
  setTimeout(() => (toastEl.style.display = "none"), ms);
}

function safeKey(email) {
  return email.replace(/\./g, "_dot_");
}

// ---------------- Role Switching ----------------
roleTiles.forEach(tile => {
  tile.addEventListener("click", () => {
    roleTiles.forEach(t => t.classList.remove("active"));
    tile.classList.add("active");
    selectedRole = tile.dataset.role;
    selectedRoleInput.value = selectedRole;
  });
});

// ---------------- Mode Switching ----------------
function setMode(newMode) {
  mode = newMode;
  if (mode === "login") {
    tabLogin.classList.add("active");
    tabSignup.classList.remove("active");
    submitBtn.textContent = "Sign in";
    altAction.textContent = "Need help?";
    nameRow.style.display = "none";
  } else {
    tabLogin.classList.remove("active");
    tabSignup.classList.add("active");
    submitBtn.textContent = "Create account";
    altAction.textContent = "Back to login";
    nameRow.style.display = "block";
  }
}
tabLogin.addEventListener("click", () => setMode("login"));
tabSignup.addEventListener("click", () => setMode("signup"));
altAction.addEventListener("click", () => {
  if (mode === "login") showToast("Enter email to reset password");
  else setMode("login");
});

// ---------------- Password Toggle ----------------
togglePwd.addEventListener("click", () => {
  const t = passwordInput.type === "password" ? "text" : "password";
  passwordInput.type = t;
  togglePwd.textContent = t === "text" ? "Hide" : "Show";
});

// ---------------- Form Submit ----------------
authForm.addEventListener("submit", async e => {
  e.preventDefault();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const name = nameInput.value.trim();

  if (!email || !password || (mode === "signup" && !name)) {
    showToast("Please fill all required fields");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = mode === "login" ? "Signing in..." : "Creating...";

  try {
    const userKey = safeKey(email);

    // ------------ LOGIN ------------
    if (mode === "login") {
      await auth.signInWithEmailAndPassword(email, password);

      const snap = await db.ref("users/" + userKey).once("value");
      const data = snap.val();

      showToast("Welcome!");

      setTimeout(() => {
        if (data && data.role === "official") {
          location.href = "officials-interface.html";
        } else {
          location.href = "information.html";
        }
      }, 500);

    // ------------ SIGNUP ------------
    } else {
      await auth.createUserWithEmailAndPassword(email, password);

      await db.ref("users/" + userKey).set({
        email,
        name,
        role: selectedRole,
        fcmToken: "", // ✅ reserved for first-time notification permission
        createdAt: new Date().toISOString()
      });

      showToast("Account created!");

      setTimeout(() => {
        if (selectedRole === "official") {
          location.href = "officials-interface.html";
        } else {
          location.href = "information.html";
        }
      }, 800);
    }

  } catch (err) {
    showToast(err.message || "Error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = mode === "login" ? "Sign in" : "Create account";
  }
});
