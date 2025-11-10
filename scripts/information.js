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
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();

// ---------------- Safe Key for Firebase ----------------
function safeKey(email) {
  return email.replace(/\./g, "_dot_");
}

// ---------------- Navigate to Register Trip ----------------
document.getElementById("registerTripBtn").addEventListener("click", () => {
  location.href = "tourist-interface.html";
});

// ---------------- Load User Data ----------------
auth.onAuthStateChanged(async user => {
  if (!user) return location.href = "login.html";
  const userKey = safeKey(user.email);

  document.getElementById("touristName").textContent = user.displayName || "Tourist";

  const snap = await db.ref("users/" + userKey).once("value");
  const userData = snap.exists() ? snap.val() : null;
  if (!userData) return;

  // ---------- Current Trip ----------
  const currentTripContainer = document.getElementById("currentTrip");
  currentTripContainer.innerHTML = '';

  if (userData.currentTrip) {
    const trip = userData.currentTrip;
    const tripDiv = document.createElement("div");
    tripDiv.innerHTML = `
      <div><strong>Trip details</strong></div>
      <span>Name: ${trip.name}</span><br>
      <span>Phone: ${trip.phone}</span><br>
      <span>Vehicle: ${trip.vehicle}</span><br>
      <span>Vehicle Type: ${trip.vehicleType}</span><br>
      <span>Date: ${trip.date}</span><br>
      <span>Passengers: ${trip.passengers}</span><br>
      <div id="currentTripQr"></div>
      <div class="buttons-row">
        <button class="btn-action btn-stop" id="stopTrackingBtn" style="display:none;">Stop Tracking</button>
        <button class="btn-action btn-resume" id="resumeTrackingBtn" style="display:none;">Resume Tracking</button>
        <button class="btn-action btn-download" id="downloadQrBtn">Download QR</button>
        <button class="btn-action btn-sos" id="sosBtn" style="background-color:red; color:white; display:none;">SOS</button>
      </div>
    `;
    currentTripContainer.appendChild(tripDiv);

    // QR Code
    const qr = new QRCode(document.getElementById("currentTripQr"), { text: JSON.stringify({ phone: trip.phone, paid: trip.paid }), width: 200, height: 200 });

    const stopBtn = document.getElementById("stopTrackingBtn");
    const resumeBtn = document.getElementById("resumeTrackingBtn");
    const downloadBtn = document.getElementById("downloadQrBtn");
    const sosBtn = document.getElementById("sosBtn");
    downloadBtn.style.width = "150px"; 

    // Download QR
    downloadBtn.addEventListener("click", () => {
      const qrCanvas = currentTripContainer.querySelector("#currentTripQr canvas");
      const link = document.createElement("a");
      link.href = qrCanvas.toDataURL("image/png");
      link.download = `Trip_QR_${trip.date}.png`;
      link.click();
    });

    // Stop / Resume buttons visibility based on entered
    db.ref(`users/${userKey}/currentTrip/entered`).on("value", snapshot => {
      if (snapshot.exists() && snapshot.val() === true) {
        stopBtn.style.display = "inline-block";
        resumeBtn.style.display = "inline-block";
        sosBtn.style.display = "inline-block"; // show SOS when entered is true
      } else {
        stopBtn.style.display = "none";
        resumeBtn.style.display = "none";
        sosBtn.style.display = "none";
      }
    });

    // -------- Location Tracking Feature --------
    // -------- Location Tracking Feature (High Accuracy) --------
    let locationWatcherId = null;

    async function startTracking() {
      if (locationWatcherId !== null) return; // already tracking
      await db.ref(`locations/${trip.phone}`).update({ active: true }).catch(console.error);

      if (navigator.geolocation) {
        locationWatcherId = navigator.geolocation.watchPosition(
          position => {
            const { latitude, longitude, accuracy } = position.coords;
            const timestamp = Date.now();

            // Push to Firebase
            db.ref(`locations/${trip.phone}/history`).push({ latitude, longitude, accuracy, timestamp }).catch(console.error);

            console.log(`Tracked at ${latitude}, ${longitude} (accuracy: ${accuracy}m)`);
          },
          err => console.error("Geolocation error:", err),
          {
            enableHighAccuracy: true, // high accuracy mode
            maximumAge: 5000,         // cache max 5 seconds
            timeout: 10000            // max wait 10 seconds
          }
        );
      } else {
        console.error("Geolocation not supported");
      }
    }

    async function stopTracking() {
      if (locationWatcherId !== null) {
        navigator.geolocation.clearWatch(locationWatcherId);
        locationWatcherId = null;
      }
      await db.ref(`locations/${trip.phone}`).update({ active: false }).catch(console.error);
    }


    resumeBtn.addEventListener("click", async () => {
      await startTracking();
      alert("Location tracking resumed! Storing location every 10 seconds.");
    });

    stopBtn.addEventListener("click", async () => {
      await stopTracking();
      alert("Location tracking stopped!");
    });

    // -------------------- SOS BUTTON --------------------
    sosBtn.addEventListener("click", async () => {
      try {
        const tripSnap = await db.ref(`users/${userKey}/currentTrip`).once("value");
        if (!tripSnap.exists()) return alert("No active trip found!");
        const currentTrip = tripSnap.val();

        const officialsSnap = await db.ref("officials").once("value");
        if (!officialsSnap.exists()) return alert("No officials found!");

        await db.ref(`sos-active/${currentTrip.phone}`).set({
          active: true,
          timestamp: Date.now(),
          name: currentTrip.name,
          vehicle: currentTrip.vehicle,
          date: currentTrip.date
        });

        const officials = Object.values(officialsSnap.val());
        for (let email of officials) {
          await emailjs.send("service_qlhb5nl", "template_2ie5fch", {
            email: email,
            tourist_name: currentTrip.name,
            tourist_phone: currentTrip.phone,
            tourist_vehicle: currentTrip.vehicle,
            tourist_vehicleType: currentTrip.vehicleType,
            tourist_passengers: currentTrip.passengers,
            trip_date: currentTrip.date,
            danger_message: `🚨 SOS Alert! Tourist ${currentTrip.name} is in danger.`
          });
        }

        alert("🚨 SOS alert sent to all officials successfully!");
      } catch (error) {
        console.error("Error sending SOS:", error);
        alert("Failed to send SOS alert.");
      }
    });

    // -------------------- Listen for exited:true --------------------
    db.ref(`users/${userKey}/currentTrip/exited`).on("value", snapshot => {
      if (snapshot.exists() && snapshot.val() === true) {
        currentTripContainer.innerHTML = `<p style="font-weight:bold; color:green;">
          Your trip has been completed successfully. Thanks for choosing Digital QR Checkpoint! 
        </p>`;
      }
    });

    // Automatically start tracking if active
    const activeSnap = await db.ref(`locations/${trip.phone}/active`).once("value");
    if (activeSnap.exists() && activeSnap.val() === true) {
      startTracking();
      stopBtn.style.display = "inline-block";
      resumeBtn.style.display = "inline-block";
      sosBtn.style.display = "inline-block";
    }

  } else {
    currentTripContainer.innerHTML = '<p class="no-trips">No active trip currently.</p>';
  }

  // ---------- Trip History ----------
  const historyContainer = document.getElementById("tripHistory");
  historyContainer.innerHTML = '';

  const completedTripsRef = db.ref(`users/${userKey}/tripsCompleted`);

  function renderTripHistory(tripsData) {
    historyContainer.innerHTML = '';
    if (!tripsData) {
      historyContainer.innerHTML = '<p class="no-trips">No completed trips yet.</p>';
      return;
    }

    Object.entries(tripsData).forEach(([tripDate, trip]) => {
      const card = document.createElement("div");
      card.className = "trip-card";

      const formattedDate = tripDate.split("-").reverse().join("/");

      card.innerHTML = `
        <div class="trip-card-header">
          <span>Trip ${formattedDate}</span>
          <span>&#9660;</span>
        </div>
        <div class="trip-card-details">
          <span>Name: ${trip.name || "Unknown"}</span>
          <span>Phone: ${trip.phone || "Unknown"}</span>
          <span>Vehicle: ${trip.vehicle || "Unknown"}</span>
        </div>
      `;

      historyContainer.appendChild(card);

      const details = card.querySelector(".trip-card-details");
      const header = card.querySelector(".trip-card-header");

      header.addEventListener("click", () => {
        details.style.display = details.style.display === "flex" ? "none" : "flex";
      });
    });
  }

  // Initial render
  const tripsSnap = await completedTripsRef.once("value");
  renderTripHistory(tripsSnap.val());

  // Listen for new trips dynamically
  completedTripsRef.on("value", snapshot => {
    renderTripHistory(snapshot.val());
  });

});
