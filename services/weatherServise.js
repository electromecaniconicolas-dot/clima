const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";

export async function getCoordinates(city) {
  const res = await fetch(`${GEO_URL}?name=${city}&count=1&language=es`);
  const data = await res.json();
  if (!data.results) throw new Error("Ciudad no encontrada");
  return data.results[0];
}

export async function getWeather(lat, lon) {
  const res = await fetch(
    `${WEATHER_URL}?latitude=${lat}&longitude=${lon}&hourly=temperature_2m&current_weather=true`
  );
  return await res.json();
}
