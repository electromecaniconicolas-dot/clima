// ===============================
// ELEMENTOS DEL DOM
// ===============================
const form = document.getElementById("weatherForm");
const cityInput = document.getElementById("cityInput");
const geoBtn = document.getElementById("geoBtn");
const themeToggle = document.getElementById("themeToggle");

const loader = document.getElementById("loader");
const errorEl = document.getElementById("error");

const currentWeather = document.getElementById("currentWeather");
const hourlyForecast = document.getElementById("hourlyForecast");


// ===============================
// CONFIGURACIÓN
// ===============================
const CACHE_TIME = 10 * 60 * 1000; // 10 minutos


// ===============================
// CACHÉ
// ===============================
function saveCache(key, data) {
  localStorage.setItem(
    `weather_${key}`,
    JSON.stringify({ timestamp: Date.now(), data })
  );
}

function getCache(key) {
  const raw = localStorage.getItem(`weather_${key}`);
  if (!raw) return null;

  const parsed = JSON.parse(raw);
  if (Date.now() - parsed.timestamp > CACHE_TIME) {
    localStorage.removeItem(`weather_${key}`);
    return null;
  }
  return parsed.data;
}


// ===============================
// UTILIDADES UI
// ===============================
function showLoader(show) {
  loader.classList.toggle("hidden", !show);
}

function showError(message) {
  errorEl.textContent = message;
}

function clearError() {
  errorEl.textContent = "";
}


// ===============================
// DESCRIPCIÓN CLIMÁTICA
// ===============================
function weatherDescription(code) {
  const map = {
    0: "☀️ Despejado",
    1: "🌤️ Mayormente despejado",
    2: "⛅ Parcialmente nublado",
    3: "☁️ Nublado",
    45: "🌫️ Niebla",
    61: "🌧️ Lluvia ligera",
    80: "🌦️ Lluvia",
    95: "⛈️ Tormenta"
  };
  return map[code] || "Clima desconocido";
}


// ===============================
// FONDO DINÁMICO
// ===============================
function updateWeatherBackground(code) {
  const bg = document.getElementById("weather-bg");
  if (!bg) return;

  let image = "clear sky";

  if ([61, 80].includes(code)) image = "rain weather";
  else if (code === 95) image = "storm weather";
  else if ([2, 3].includes(code)) image = "cloudy weather";
  else if (code === 45) image = "fog weather";

  bg.style.backgroundImage = `
    url("https://source.unsplash.com/1600x900/?${image}")
  `;
}


// ===============================
// API
// ===============================
async function getCoordinatesByCity(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    city
  )}&count=1&language=es`;

  const res = await fetch(url);
  if (!res.ok) throw new Error("Error al buscar la ciudad");

  const data = await res.json();
  if (!data.results?.length) throw new Error("Ciudad no encontrada");

  return data.results[0];
}

async function getWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current_weather: true,
    hourly: "relative_humidity_2m,precipitation",
    daily: "temperature_2m_max,temperature_2m_min,weathercode",
    timezone: "auto"
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error("Error al obtener el clima");

  return res.json();
}


// ===============================
// RENDER
// ===============================
function renderCurrentWeather(data) {
  currentWeather.innerHTML = `
    <h2>${data.city}</h2>
    <div class="temp">${Math.round(data.temp)}°C</div>
    <p>${weatherDescription(data.code)}</p>

    <div class="weather-stats">
      <p>💨 <strong>Viento:</strong> ${data.wind} km/h</p>
      <p>💧 <strong>Humedad:</strong> ${data.humidity}%</p>
      <p>🌧️ <strong>Precipitación:</strong> ${data.rain} mm</p>
    </div>
  `;

  currentWeather.classList.remove("hidden");
}

function renderFiveDayForecast(daily) {
  hourlyForecast.innerHTML = "<h3>Pronóstico 5 días</h3>";

  daily.time.slice(0, 5).forEach((date, index) => {
    const card = document.createElement("div");
    card.className = "forecast-day";

    card.innerHTML = `
      <strong>${new Date(date).toLocaleDateString("es-ES", {
        weekday: "short",
        day: "numeric",
        month: "short"
      })}</strong>
      <p>${weatherDescription(daily.weathercode[index])}</p>
      <p>⬆️ ${Math.round(daily.temperature_2m_max[index])}°C</p>
      <p>⬇️ ${Math.round(daily.temperature_2m_min[index])}°C</p>
    `;

    hourlyForecast.appendChild(card);
  });

  hourlyForecast.classList.remove("hidden");
}


// ===============================
// FLUJO PRINCIPAL (CIUDAD)
// ===============================
async function loadWeatherByCity(city) {
  clearError();
  showLoader(true);
  currentWeather.classList.add("hidden");
  hourlyForecast.classList.add("hidden");

  const cacheKey = city.toLowerCase();

  try {
    const cached = getCache(cacheKey);
    if (cached) {
      renderCurrentWeather(cached);
      updateWeatherBackground(cached.code);
      showLoader(false);
      return;
    }

    const location = await getCoordinatesByCity(city);
    const weather = await getWeather(location.latitude, location.longitude);

    const finalData = {
      city: `${location.name}, ${location.country}`,
      temp: weather.current_weather.temperature,
      wind: weather.current_weather.windspeed,
      humidity: weather.hourly.relative_humidity_2m[0],
      rain: weather.hourly.precipitation[0],
      code: weather.current_weather.weathercode
    };

    saveCache(cacheKey, finalData);

    renderCurrentWeather(finalData);
    renderFiveDayForecast(weather.daily);
    updateWeatherBackground(finalData.code);

  } catch (err) {
    showError(err.message);
  } finally {
    showLoader(false);
  }
}


// ===============================
// EVENTOS
// ===============================
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const city = cityInput.value.trim();
  if (city) loadWeatherByCity(city);
});

geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showError("La geolocalización no está disponible");
    return;
  }

  clearError();
  showLoader(true);

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const { latitude, longitude } = pos.coords;
        const weather = await getWeather(latitude, longitude);

        const data = {
          city: "Tu ubicación",
          temp: weather.current_weather.temperature,
          wind: weather.current_weather.windspeed,
          humidity: weather.hourly.relative_humidity_2m[0],
          rain: weather.hourly.precipitation[0],
          code: weather.current_weather.weathercode
        };

        renderCurrentWeather(data);
        renderFiveDayForecast(weather.daily);
        updateWeatherBackground(data.code);

      } catch {
        showError("No se pudo obtener el clima");
      } finally {
        showLoader(false);
      }
    },
    () => {
      showLoader(false);
      showError("Permiso de ubicación denegado");
    }
  );
});

themeToggle.addEventListener("click", () => {
  const body = document.body;
  const isDark = body.dataset.theme === "dark";
  body.dataset.theme = isDark ? "light" : "dark";
  themeToggle.textContent = isDark ? "☀️" : "🌙";
});

