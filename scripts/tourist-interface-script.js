import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, set } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

// ---------------- Firebase Init ----------------
const firebaseConfig = {
  apiKey: "AIzaSyCEdEkCZ7B-rWWa4Cpoyt0cJvhbMf4cVfs",
  authDomain: "auction-app-8da3c.firebaseapp.com",
  databaseURL: "https://auction-app-8da3c-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "auction-app-8da3c",
  storageBucket: "auction-app-8da3c.appspot.com",
  messagingSenderId: "706577505619",
  appId: "1:706577505619:web:58b539edd79adc52ba95a6",
  measurementId: "G-3WP88NW550"
};

// ---------------- Initialize ----------------
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);

const form = document.getElementById("touristForm");
const loadingMsg = document.getElementById("loadingMsg");
const useLocationCheckbox = document.getElementById("useLocation");
const locationDisplay = document.getElementById("locationDisplay");

// ✅ Add refresh location button
const refreshBtn = document.createElement("button");
refreshBtn.textContent = "Refresh Location";
refreshBtn.style.marginTop = "10px";
refreshBtn.style.display = "none";
locationDisplay.parentNode.appendChild(refreshBtn);

let userLatitude = null;
let userLongitude = null;
let userPlaceName = null;

// ✅ Auth State
onAuthStateChanged(auth, (user) => {
  if (user) {
    console.log("✅ Logged in as:", user.email);
    loadingMsg.style.display = "none";
    form.style.display = "block";
    startApp(user);
  } else {
    alert("You must be logged in first!");
    window.location.href = "login.html";
  }
});

// ---------------- Main Logic ----------------
function startApp(user) {
  const userEmail = user.email.replace(/\./g, "_dot_");
  const today = new Date().toISOString().split("T")[0];
  document.getElementById("date").setAttribute("min", today);

  // ---------------- Location Fetch ----------------
  async function fetchLocation() {
    if (!navigator.geolocation) {
      locationDisplay.textContent = "Geolocation not supported by your browser.";
      useLocationCheckbox.checked = false;
      return;
    }

    locationDisplay.textContent = "Fetching location...";
    refreshBtn.style.display = "inline-block";

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        userLatitude = pos.coords.latitude;
        userLongitude = pos.coords.longitude;
        const accuracy = pos.coords.accuracy;

        if (accuracy > 100) {
          locationDisplay.textContent = `⚠️ Location may be inaccurate (±${accuracy} m)`;
        }

        // Reverse geocoding
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${userLatitude}&lon=${userLongitude}&format=json`
          );
          const data = await res.json();
          userPlaceName = data.display_name || "Unknown location";

          locationDisplay.innerHTML = `
            <strong>Latitude:</strong> ${userLatitude.toFixed(5)}<br>
            <strong>Longitude:</strong> ${userLongitude.toFixed(5)}<br>
            <strong>Place:</strong> ${userPlaceName} (±${accuracy} m)
          `;
        } catch (err) {
          console.error("Reverse geocoding failed:", err);
          locationDisplay.textContent = `Latitude: ${userLatitude.toFixed(5)}, Longitude: ${userLongitude.toFixed(5)} (Place not found)`;
        }
      },
      (err) => {
        console.error(err);
        locationDisplay.textContent = "Unable to fetch location. Please allow access.";
        useLocationCheckbox.checked = false;
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }

  // ✅ Handle checkbox click
  useLocationCheckbox.addEventListener("change", () => {
    if (useLocationCheckbox.checked) {
      fetchLocation();
    } else {
      userLatitude = null;
      userLongitude = null;
      userPlaceName = null;
      locationDisplay.textContent = "";
      refreshBtn.style.display = "none";
    }
  });

  // ✅ Refresh button click
  refreshBtn.addEventListener("click", () => {
    fetchLocation();
  });

  // ---------------- Form submission ----------------
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("name").value;
    const phone = document.getElementById("phone").value;
    const vehicle = document.getElementById("vehicle").value;
    const vehicleType = document.getElementById("vehicleType").value;
    const date = document.getElementById("date").value;
    const passengers = document.getElementById("passengers").value;

    if (new Date(date) < new Date(today)) {
      alert("You cannot register for past dates.");
      return;
    }

    const paidStatus = true;
    const tripName = `Trip ${new Date().toISOString().split("T")[0]}`;

    // ✅ Generate QR Code
    const qrContainer = document.getElementById("hiddenQR");
    qrContainer.innerHTML = "";
    const qrData = JSON.stringify({ phone, paid: paidStatus, tripName });
    new QRCode(qrContainer, { text: qrData, width: 200, height: 200 });

    setTimeout(async () => {
      const canvas = qrContainer.querySelector("canvas");
      let qrBase64 = null;
      if (canvas) qrBase64 = canvas.toDataURL("image/png");

      const dataObj = {
        id: phone,
        name,
        phone,
        vehicle,
        vehicleType,
        date,
        passengers,
        paid: paidStatus,
        entered: false,
        tripName,
        createdAt: new Date().toISOString(),
        qrCode: qrBase64 || null,
      };

      // ✅ Include location if available
      if (userLatitude && userLongitude) {
        dataObj.location = {
          latitude: userLatitude,
          longitude: userLongitude,
          place: userPlaceName || "Unknown",
        };
      }

      try {
        await set(ref(db, "registrations/" + phone), dataObj);
        await set(ref(db, "users/" + userEmail + "/phone"), phone);
        await set(ref(db, "users/" + userEmail + "/currentTrip"), dataObj);

        alert("✅ Trip registered successfully!");
        window.location.href = "information.html";
      } catch (err) {
        console.error("❌ Error saving data:", err);
        alert("Error while saving data. Check console for details.");
      }
    }, 500);
  });
}
