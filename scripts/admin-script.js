// admin-script.js

// Firebase setup
const firebaseConfig = {
  databaseURL: "https://auction-app-8da3c-default-rtdb.asia-southeast1.firebasedatabase.app/"
};
firebase.initializeApp(firebaseConfig);
const database = firebase.database();

// UI elements
const registeredCountEl = document.getElementById('registeredCount');
const enteredCountEl = document.getElementById('enteredCount');
const exitedCountEl = document.getElementById('exitedCount');
const notExitedCountEl = document.getElementById('notExitedCount');
const touristsListEl = document.getElementById('touristsList');

// Pie chart setup
const ctx = document.getElementById('passengerChart').getContext('2d');
const passengerChart = new Chart(ctx, {
  type: 'pie',
  data: {
    labels: ['Registered', 'Entered', 'Exited', 'Not Exited'],
    datasets: [{
      data: [0, 0, 0, 0],
      backgroundColor: ['#3498db', '#2ecc71', '#e74c3c', '#f1c40f'],
    }]
  },
  options: {
    responsive: true,
    maintainAspectRatio:false,
    plugins: {
      legend: {
        position: 'bottom'
      },
      tooltip: {
        callbacks: {
          label: function(context) {
            return `${context.label}: ${context.raw}`;
          }
        }
      }
    }
  }
});

// Get today's date in YYYY-MM-DD
const todayObj = new Date();
const yyyy = todayObj.getFullYear();
const mm = String(todayObj.getMonth() + 1).padStart(2, '0');
const dd = String(todayObj.getDate()).padStart(2, '0');
const today = `${yyyy}-${mm}-${dd}`;

// Listen to registrations in real-time
database.ref('registrations').on('value', snapshot => {
  const regs = snapshot.val();
  if (!regs) {
    registeredCountEl.textContent = 0;
    enteredCountEl.textContent = 0;
    exitedCountEl.textContent = 0;
    notExitedCountEl.textContent = 0;
    passengersChartUpdate(0,0,0,0);
    touristsListEl.innerHTML = "<p>No tourists yet.</p>";
    return;
  }

  let registered = 0;
  let entered = 0;
  let exited = 0;
  let touristsHtml = "";

  Object.values(regs).forEach(reg => {
    if (reg.date === today) {
      const passengerCount = Number(reg.passengers) || 1;
      registered += passengerCount;

      const isEntered = reg.entered === true || reg.entered === "true";
      const isExited = reg.exited === true || reg.exited === "true";

      if (isEntered) entered += passengerCount;
      if (isExited) exited += passengerCount;

      // Tourist list item
      touristsHtml += `
        <div class="tourist-item" data-phone="${reg.id}">
          <span>${reg.name}</span> (${passengerCount} passengers)
        </div>
      `;
    }
  });

  const notExited = Math.max(entered - exited, 0);

  // Update UI
  registeredCountEl.textContent = registered;
  enteredCountEl.textContent = entered;
  exitedCountEl.textContent = exited;
  notExitedCountEl.textContent = notExited;

  // Update pie chart
  passengerChart.data.datasets[0].data = [registered, entered, exited, notExited];
  passengerChart.update();

  touristsListEl.innerHTML = touristsHtml || "<p>No tourists yet.</p>";

  // Add click listeners to tourist items
  const items = document.querySelectorAll('.tourist-item');
  items.forEach(item => {
    item.addEventListener('click', () => {
      const phone = item.dataset.phone;
      window.location.href = `user.html?phone=${phone}`;
    });
  });
});
