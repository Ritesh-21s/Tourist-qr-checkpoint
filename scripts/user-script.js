// Initialize Firebase
const firebaseConfig = {
  databaseURL: "https://auction-app-8da3c-default-rtdb.asia-southeast1.firebasedatabase.app/"
};
firebase.initializeApp(firebaseConfig);
const database = firebase.database();

// ORS API Key
const ORS_API_KEY = "eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6ImJhOWRhZTNiYTE0OTQwMjE5NzkyMmMxYjUzNGE4MjFjIiwiaCI6Im11cm11cjY0In0=";

// Extract phone from URL
const urlParams = new URLSearchParams(window.location.search);
const phone = urlParams.get("phone");
if (!phone) alert("No tourist selected!");

// DOM Elements
const nameEl = document.getElementById("name");
const phoneEl = document.getElementById("phone");
const vehicleEl = document.getElementById("vehicle");
const vehicleTypeEl = document.getElementById("vehicleType");
const passengersEl = document.getElementById("passengers");
const latestLocationEl = document.getElementById("latestLocation");
const placeEl = document.getElementById("place");

// Initialize map
const map = L.map("map").setView([0, 0], 2);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap contributors"
}).addTo(map);

let routeLayerGroup = L.layerGroup().addTo(map);
let latestMarker = null;

// 🧭 Reverse Geocoding function (fetch place name)
async function getPlaceName(latitude, longitude) {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
    );
    if (!response.ok) throw new Error("Failed to fetch place name");
    const data = await response.json();
    return data.display_name || "Unknown location";
  } catch (error) {
    console.error("Reverse geocoding error:", error);
    return "Unknown location";
  }
}

// 1️⃣ Fetch registration details (for place info)
database.ref(`registrations/${phone}`).on("value", (snapshot) => {
  const data = snapshot.val();
  if (!data) return;

  nameEl.textContent = data.name || "—";
  phoneEl.textContent = data.phone || "—";
  vehicleEl.textContent = data.vehicle || "—";
  vehicleTypeEl.textContent = data.vehicleType || "—";
  passengersEl.textContent = data.passengers || "—";

  if (data.location && data.location.place) {
    placeEl.textContent = data.location.place;
  } else {
    placeEl.textContent = "Not available";
  }
});

// 2️⃣ Fetch and draw route from location history
database.ref(`locations/${phone}/history`).on("value", async (snapshot) => {
  const history = snapshot.val();
  if (!history) return;

  const points = Object.values(history);
  if (points.length === 0) return;

  // Sort by timestamp (just in case)
  points.sort((a, b) => a.timestamp - b.timestamp);

  // Clear old layers
  routeLayerGroup.clearLayers();

  // Prepare coordinates for ORS route
  const coordinates = points.map((p) => [p.longitude, p.latitude]);

  try {
    // Fetch route line from ORS
    const response = await fetch(
      "https://api.openrouteservice.org/v2/directions/driving-car/geojson",
      {
        method: "POST",
        headers: {
          Authorization: ORS_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ coordinates })
      }
    );

    if (!response.ok) throw new Error("ORS route request failed");
    const routeData = await response.json();

    // Draw the route line
    const routeLine = L.geoJSON(routeData, {
      style: { color: "#007bff", weight: 5 }
    }).addTo(routeLayerGroup);

    // Add markers for each location (only place names)
    for (let i = 0; i < points.length; i++) {
      const loc = points[i];
      const placeName = await getPlaceName(loc.latitude, loc.longitude);
      L.marker([loc.latitude, loc.longitude])
        .addTo(routeLayerGroup)
        .bindTooltip(
          `
          <b>📍 Stop ${i + 1}</b><br>
          <b>Time:</b> ${new Date(loc.timestamp).toLocaleString()}<br>
          <b>${placeName}</b>
          `,
          { direction: "top", offset: [0, -10], opacity: 0.9 }
        )
        .bindPopup(
          `
          <b>📍 Stop ${i + 1}</b><br>
          <b>Time:</b> ${new Date(loc.timestamp).toLocaleString()}<br>
          <b>${placeName}</b>
          `
        );
    }

    // Highlight latest marker
    const latest = points[points.length - 1];
    if (latestMarker) map.removeLayer(latestMarker);

    const latestPlace = await getPlaceName(latest.latitude, latest.longitude);

    latestMarker = L.marker([latest.latitude, latest.longitude], {
      icon: L.icon({
        iconUrl: "https://maps.gstatic.com/mapfiles/ms2/micons/green-dot.png",
        iconSize: [32, 32],
        iconAnchor: [16, 32]
      })
    })
      .bindTooltip("<b>Latest Location</b>", {
        permanent: true,
        direction: "right",
        offset: [10, 0],
        opacity: 0.9
      })
      .addTo(routeLayerGroup);

    // Display only place name (no coordinates)
    latestLocationEl.textContent = latestPlace;

    // Fit map to route
    map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });
  } catch (err) {
    console.error("Error fetching ORS route:", err);
  }
});
