"use strict";

/* ==========================================================================
   ATMOS – Live Weather Intelligence Dashboard
   Pure ES6+ Vanilla JavaScript | Open-Meteo API Integration | LocalStorage
   ========================================================================== */

const API_CONFIG = Object.freeze({
  GEOCODING_BASE: "https://geocoding-api.open-meteo.com/v1/search",
  FORECAST_BASE: "https://api.open-meteo.com/v1/forecast",
  GEOCODING_COUNT: 5,
  FORECAST_DAYS: 5,
});

const STORAGE_KEYS = Object.freeze({
  RECENT_CITIES: "atmos_recent_cities",
  LAST_CITY: "atmos_last_city",
  UNIT: "atmos_unit",
});

const MAX_RECENT_CITIES = 5;

/**
 * Official WMO Weather Interpretation Codes (WW) used by Open-Meteo.
 * All descriptions are strictly emoji-free and human-readable.
 */
const WMO_WEATHER_MAP = Object.freeze({
  0: { label: "Clear sky", icon: "clear", theme: "theme-clear" },
  1: { label: "Mainly clear", icon: "mostly-clear", theme: "theme-clear" },
  2: { label: "Partly cloudy", icon: "partly-cloudy", theme: "theme-cloudy" },
  3: { label: "Overcast", icon: "overcast", theme: "theme-cloudy" },
  45: { label: "Fog", icon: "fog", theme: "theme-fog" },
  48: { label: "Depositing rime fog", icon: "fog", theme: "theme-fog" },
  51: { label: "Light drizzle", icon: "drizzle", theme: "theme-rain" },
  53: { label: "Moderate drizzle", icon: "drizzle", theme: "theme-rain" },
  55: { label: "Dense drizzle", icon: "drizzle", theme: "theme-rain" },
  56: { label: "Light freezing drizzle", icon: "freezing-rain", theme: "theme-rain" },
  57: { label: "Dense freezing drizzle", icon: "freezing-rain", theme: "theme-rain" },
  61: { label: "Slight rain", icon: "rain", theme: "theme-rain" },
  63: { label: "Moderate rain", icon: "rain", theme: "theme-rain" },
  65: { label: "Heavy rain", icon: "rain", theme: "theme-rain" },
  66: { label: "Light freezing rain", icon: "freezing-rain", theme: "theme-rain" },
  67: { label: "Heavy freezing rain", icon: "freezing-rain", theme: "theme-rain" },
  71: { label: "Slight snowfall", icon: "snow", theme: "theme-snow" },
  73: { label: "Moderate snowfall", icon: "snow", theme: "theme-snow" },
  75: { label: "Heavy snowfall", icon: "snow", theme: "theme-snow" },
  77: { label: "Snow grains", icon: "snow", theme: "theme-snow" },
  80: { label: "Slight rain showers", icon: "showers", theme: "theme-rain" },
  81: { label: "Moderate rain showers", icon: "showers", theme: "theme-rain" },
  82: { label: "Violent rain showers", icon: "showers", theme: "theme-rain" },
  85: { label: "Slight snow showers", icon: "snow", theme: "theme-snow" },
  86: { label: "Heavy snow showers", icon: "snow", theme: "theme-snow" },
  95: { label: "Thunderstorm", icon: "thunderstorm", theme: "theme-storm" },
  96: { label: "Thunderstorm with slight hail", icon: "hail", theme: "theme-storm" },
  99: { label: "Thunderstorm with heavy hail", icon: "hail", theme: "theme-storm" },
});

/* Custom Error Types for Clear Error State Handling */
class WeatherAppError extends Error {
  constructor(title, message, kind = "api") {
    super(message);
    this.name = "WeatherAppError";
    this.title = title;
    this.kind = kind;
  }
}

/* Application State */
const appState = {
  unit: "C",
  recentCities: [],
  currentLocation: null,
  weatherData: null,
  lastRetryAction: null,
  activeAbortController: null,
  activeRequestId: 0,
  isLoading: false,
};

/* Cached DOM References */
const dom = {
  body: document.body,
  liveStatusBadge: document.getElementById("liveStatusBadge"),
  liveStatusText: document.getElementById("liveStatusText"),
  currentDate: document.getElementById("currentDate"),
  unitCelsiusBtn: document.getElementById("unitCelsiusBtn"),
  unitFahrenheitBtn: document.getElementById("unitFahrenheitBtn"),

  searchForm: document.getElementById("searchForm"),
  cityInput: document.getElementById("cityInput"),
  searchBtn: document.getElementById("searchBtn"),
  locationBtn: document.getElementById("locationBtn"),
  searchFeedback: document.getElementById("searchFeedback"),

  recentSearchesSection: document.getElementById("recentSearchesSection"),
  recentChipsList: document.getElementById("recentChipsList"),
  clearHistoryBtn: document.getElementById("clearHistoryBtn"),

  emptyState: document.getElementById("emptyState"),
  loadingState: document.getElementById("loadingState"),
  loadingTitle: document.getElementById("loadingTitle"),
  loadingDescription: document.getElementById("loadingDescription"),
  errorState: document.getElementById("errorState"),
  errorTitle: document.getElementById("errorTitle"),
  errorMessage: document.getElementById("errorMessage"),
  retryBtn: document.getElementById("retryBtn"),
  dismissErrorBtn: document.getElementById("dismissErrorBtn"),

  weatherContent: document.getElementById("weatherContent"),
  cityName: document.getElementById("cityName"),
  dayNightBadge: document.getElementById("dayNightBadge"),
  locationRegion: document.getElementById("locationRegion"),
  locationMeta: document.getElementById("locationMeta"),
  lastUpdated: document.getElementById("lastUpdated"),
  currentWeatherIcon: document.getElementById("currentWeatherIcon"),
  currentTemp: document.getElementById("currentTemp"),
  currentTempUnit: document.getElementById("currentTempUnit"),
  weatherCondition: document.getElementById("weatherCondition"),
  feelsLikeTemp: document.getElementById("feelsLikeTemp"),
  todayHighLow: document.getElementById("todayHighLow"),

  insightsList: document.getElementById("insightsList"),
  metricsTimezoneCaption: document.getElementById("metricsTimezoneCaption"),
  metricHumidity: document.getElementById("metricHumidity"),
  metricHumidityNote: document.getElementById("metricHumidityNote"),
  metricWind: document.getElementById("metricWind"),
  metricWindNote: document.getElementById("metricWindNote"),
  metricPrecipitation: document.getElementById("metricPrecipitation"),
  metricPrecipitationNote: document.getElementById("metricPrecipitationNote"),
  metricPressure: document.getElementById("metricPressure"),
  metricPressureNote: document.getElementById("metricPressureNote"),
  metricSunrise: document.getElementById("metricSunrise"),
  metricSunset: document.getElementById("metricSunset"),
  solarTimezoneNote: document.getElementById("solarTimezoneNote"),
  forecastGrid: document.getElementById("forecastGrid"),
};

/* ==========================================================================
   Reusable API Endpoint Builders & Network Helpers
   ========================================================================== */

function buildGeocodingUrl(cityName) {
  const encodedCity = encodeURIComponent(cityName);
  return `${API_CONFIG.GEOCODING_BASE}?name=${encodedCity}&count=${API_CONFIG.GEOCODING_COUNT}&language=en&format=json`;
}

function buildForecastUrl(latitude, longitude) {
  const currentFields = [
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "precipitation",
    "weather_code",
    "wind_speed_10m",
    "surface_pressure",
    "is_day",
  ].join(",");

  const dailyFields = [
    "weather_code",
    "temperature_2m_max",
    "temperature_2m_min",
    "sunrise",
    "sunset",
  ].join(",");

  return (
    `${API_CONFIG.FORECAST_BASE}?latitude=${encodeURIComponent(latitude)}` +
    `&longitude=${encodeURIComponent(longitude)}` +
    `&current=${currentFields}` +
    `&daily=${dailyFields}` +
    `&forecast_days=${API_CONFIG.FORECAST_DAYS}` +
    `&timezone=auto`
  );
}

async function fetchJsonWithHandling(url, signal) {
  let response;

  try {
    response = await fetch(url, { signal });
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw error;
    }
    throw new WeatherAppError(
      "Network connection unavailable",
      "Unable to reach the Open-Meteo weather service. Check your internet connection and try again.",
      "network"
    );
  }

  if (!response.ok) {
    throw new WeatherAppError(
      "Weather service error",
      `The weather server responded with HTTP status ${response.status}. Please try again shortly.`,
      "api"
    );
  }

  try {
    return await response.json();
  } catch {
    throw new WeatherAppError(
      "Invalid API response",
      "Received malformed weather data from the server. Please try searching again.",
      "api"
    );
  }
}

async function geocodeCity(cityName, signal) {
  const url = buildGeocodingUrl(cityName);
  const data = await fetchJsonWithHandling(url, signal);

  if (!data || !Array.isArray(data.results) || data.results.length === 0) {
    throw new WeatherAppError(
      "City Not Found",
      `We could not find a matching city for "${cityName}". Check the spelling or try another nearby city.`,
      "not-found"
    );
  }

  const bestMatch = data.results[0];
  if (
    typeof bestMatch.latitude !== "number" ||
    typeof bestMatch.longitude !== "number"
  ) {
    throw new WeatherAppError(
      "Incomplete location data",
      "The geocoding service did not return valid coordinates for this city.",
      "api"
    );
  }

  return {
    name: bestMatch.name || cityName,
    country: bestMatch.country || "",
    admin1: bestMatch.admin1 || "",
    latitude: bestMatch.latitude,
    longitude: bestMatch.longitude,
    isCurrentPosition: false,
  };
}

async function fetchWeatherForecast(latitude, longitude, signal) {
  const url = buildForecastUrl(latitude, longitude);
  const data = await fetchJsonWithHandling(url, signal);

  if (!data || !data.current || !data.daily || !Array.isArray(data.daily.time)) {
    throw new WeatherAppError(
      "Incomplete weather data",
      "The forecast response is missing required atmospheric metrics. Please try again.",
      "api"
    );
  }

  return data;
}

/* ==========================================================================
   Validation, Interpretation & Formatting Helpers
   ========================================================================== */

function validateCityInput(rawInput) {
  const trimmed = typeof rawInput === "string" ? rawInput.trim() : "";

  if (!trimmed) {
    return {
      valid: false,
      message: "Please enter a city name before searching.",
    };
  }

  if (trimmed.length < 2) {
    return {
      valid: false,
      message: "Please enter at least 2 characters for the city name.",
    };
  }

  // Allow international city letters, spaces, hyphens, apostrophes, periods, and commas
  const validCharsPattern = /^[\p{L}\s'.\-,]+$/u;
  const hasLetterPattern = /\p{L}/u;

  if (!validCharsPattern.test(trimmed) || !hasLetterPattern.test(trimmed)) {
    return {
      valid: false,
      message: "Please enter a valid city name using letters, spaces, or hyphens.",
    };
  }

  return {
    valid: true,
    value: trimmed,
  };
}

function interpretWeatherCode(code) {
  if (Object.prototype.hasOwnProperty.call(WMO_WEATHER_MAP, code)) {
    return WMO_WEATHER_MAP[code];
  }
  return {
    label: "Variable conditions",
    icon: "partly-cloudy",
    theme: "theme-cloudy",
  };
}

function convertTemperature(celsiusValue, unit) {
  if (typeof celsiusValue !== "number" || Number.isNaN(celsiusValue)) {
    return 0;
  }
  if (unit === "F") {
    return Math.round((celsiusValue * 9) / 5 + 32);
  }
  return Math.round(celsiusValue);
}

function formatTempWithUnit(celsiusValue, unit) {
  return `${convertTemperature(celsiusValue, unit)}°${unit}`;
}

function formatLocationClockTime(isoDateTimeStr) {
  if (typeof isoDateTimeStr !== "string") {
    return "--:--";
  }
  const match = isoDateTimeStr.match(/T(\d{2}):(\d{2})/);
  if (!match) {
    return "--:--";
  }

  const hours24 = Number(match[1]);
  const minutes = match[2];
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${minutes} ${period}`;
}

function formatForecastDateParts(isoDateStr, index) {
  // Parse at UTC noon so browser timezone never shifts the calendar day
  const safeDate = new Date(`${isoDateStr}T12:00:00Z`);
  if (Number.isNaN(safeDate.getTime())) {
    return { dayName: "Day", calendarDate: isoDateStr };
  }

  const weekday = safeDate.toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });

  const calendarDate = safeDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

  return {
    dayName: index === 0 ? `Today (${weekday})` : weekday,
    calendarDate,
  };
}

function formatCoordinates(lat, lon) {
  const latDir = lat >= 0 ? "N" : "S";
  const lonDir = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}° ${latDir}, ${Math.abs(lon).toFixed(2)}° ${lonDir}`;
}

function describeHumidity(humidity) {
  if (humidity >= 80) return "Very humid air";
  if (humidity >= 60) return "Moderately humid";
  if (humidity >= 35) return "Comfortable moisture";
  return "Dry atmospheric air";
}

function describeWind(speedKmh) {
  if (speedKmh >= 40) return "Strong winds";
  if (speedKmh >= 22) return "Breezy conditions";
  if (speedKmh >= 10) return "Gentle breeze";
  return "Calm winds";
}

function describePressure(pressureHpa) {
  if (pressureHpa >= 1020) return "High pressure system";
  if (pressureHpa >= 1005) return "Normal sea-level range";
  return "Low pressure system";
}

function describePrecipitation(precipMm) {
  if (precipMm >= 5) return "Active heavy rainfall";
  if (precipMm > 0) return "Light measurable moisture";
  return "No active precipitation";
}

/* ==========================================================================
   Actionable Weather Insights (Strictly Based on Live API Data)
   ========================================================================== */

function generateWeatherInsights(current, daily) {
  const insights = [];
  const code = current.weather_code;
  const tempC = current.temperature_2m;
  const feelsC = current.apparent_temperature;
  const wind = current.wind_speed_10m;
  const humidity = current.relative_humidity_2m;
  const precip = current.precipitation;

  const isStorm = code >= 95;
  const isSnow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  const isRain =
    (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || precip > 0;
  const isFog = code === 45 || code === 48;

  if (isStorm) {
    insights.push({
      title: "Thunderstorm activity nearby",
      text: "Avoid open outdoor areas if possible and carry waterproof protection when stepping out.",
    });
  } else if (isSnow) {
    insights.push({
      title: "Winter precipitation expected",
      text: "Wear insulated outerwear and footwear with reliable traction for snowy surfaces.",
    });
  } else if (isRain) {
    insights.push({
      title: "Carry an umbrella",
      text: "Wet conditions or measurable precipitation are present. A compact umbrella or light rain shell is recommended.",
    });
  } else {
    insights.push({
      title: "Dry conditions right now",
      text: "No active rainfall is detected in the current reading, making outdoor travel straightforward.",
    });
  }

  if (tempC >= 32 || feelsC >= 34) {
    insights.push({
      title: "Stay hydrated in the heat",
      text: "Temperatures are high. Carry drinking water, wear breathable fabrics, and seek shade during midday hours.",
    });
  } else if (tempC >= 24) {
    insights.push({
      title: "Warm outdoor conditions",
      text: "Light, breathable clothing is ideal. Keep water handy if spending extended time outdoors.",
    });
  } else if (tempC >= 15) {
    insights.push({
      title: "Comfortable mild weather",
      text: "Pleasant ambient temperatures right now; a light layer is helpful after sunset.",
    });
  } else {
    insights.push({
      title: "Dress warmly",
      text: "Cooler air temperatures are present. Wearing layered clothing or a warm jacket will keep you comfortable.",
    });
  }

  if (isFog) {
    insights.push({
      title: "Reduced visibility from fog",
      text: "Allow extra travel time and keep low-beam headlights on when driving through hazy stretches.",
    });
  } else if (wind >= 25) {
    insights.push({
      title: "Noticeably breezy winds",
      text: `Wind speeds are around ${Math.round(wind)} km/h. A wind-resistant outer layer is useful.`,
    });
  } else if (humidity >= 78) {
    insights.push({
      title: "Elevated humidity",
      text: `Relative humidity is ${Math.round(humidity)}%, which can make the air feel warmer than the thermometer reading.`,
    });
  } else if (daily && Array.isArray(daily.temperature_2m_max) && Array.isArray(daily.temperature_2m_min)) {
    const spread = Math.round(daily.temperature_2m_max[0] - daily.temperature_2m_min[0]);
    insights.push({
      title: "Daily temperature swing",
      text: `Expect roughly a ${spread}°C difference between today's high and low; plan an extra layer if out late.`,
    });
  }

  return insights.slice(0, 3);
}

/* ==========================================================================
   Safe SVG Weather Icon Builder (Zero innerHTML, Zero ID Collisions)
   ========================================================================== */

function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(([key, value]) => {
    el.setAttribute(key, String(value));
  });
  return el;
}

function addCloudShape(svg, fill = "#CBD5E1", stroke = "#94A3B8", yOffset = 0) {
  svg.appendChild(
    createSvgElement("path", {
      d: `M21 ${44 + yOffset}H45.5C50.7467 ${44 + yOffset} 55 ${39.7467 + yOffset} 55 ${34.5 + yOffset}C55 ${29.5294 + yOffset} 51.1782 ${25.4487 + yOffset} 46.3067 ${25.0359 + yOffset}C44.4557 ${18.6725 + yOffset} 38.5738 ${14 + yOffset} 31.6 ${14 + yOffset}C23.1516 ${14 + yOffset} 16.3 ${20.8516 + yOffset} 16.3 ${29.3 + yOffset}C16.3 ${29.7478 + yOffset} 16.3193 ${30.1912 + yOffset} 16.3571 ${30.6295 + yOffset}C12.1636 ${31.5944 + yOffset} 9 ${35.3446 + yOffset} 9 ${39.85 + yOffset}C9 ${42.142 + yOffset} 10.858 ${44 + yOffset} 13.15 ${44 + yOffset}H21Z`,
      fill,
      stroke,
      "stroke-width": "1.6",
      "stroke-linejoin": "round",
    })
  );
}

function addSunDisc(svg, cx, cy, r, withRays = true) {
  svg.appendChild(
    createSvgElement("circle", {
      cx,
      cy,
      r,
      fill: "#FACC15",
    })
  );

  if (withRays) {
    const rayAngles = [0, 45, 90, 135, 180, 225, 270, 315];
    rayAngles.forEach((deg) => {
      const rad = (deg * Math.PI) / 180;
      const x1 = cx + Math.cos(rad) * (r + 3.5);
      const y1 = cy + Math.sin(rad) * (r + 3.5);
      const x2 = cx + Math.cos(rad) * (r + 7.5);
      const y2 = cy + Math.sin(rad) * (r + 7.5);
      svg.appendChild(
        createSvgElement("line", {
          x1: x1.toFixed(1),
          y1: y1.toFixed(1),
          x2: x2.toFixed(1),
          y2: y2.toFixed(1),
          stroke: "#FDE047",
          "stroke-width": "2.4",
          "stroke-linecap": "round",
        })
      );
    });
  }
}

function addMoonCrescent(svg, cx, cy) {
  svg.appendChild(
    createSvgElement("path", {
      d: `M${cx + 4} ${cy - 11}C${cx - 3.5} ${cy - 11} ${cx - 9.5} ${cy - 5} ${cx - 9.5} ${cy + 2.5}C${cx - 9.5} ${cy + 10} ${cx - 3.5} ${cy + 16} ${cx + 4} ${cy + 16}C${cx + 8.3} ${cy + 16} ${cx + 12.1} ${cy + 14} ${cx + 14.5} ${cy + 10.9}C${cx + 13.3} ${cy + 11.2} ${cx + 12} ${cy + 11.4} ${cx + 10.6} ${cy + 11.4}C${cx + 3.9} ${cy + 11.4} ${cx - 1.5} ${cy + 6} ${cx - 1.5} ${cy - 0.7}C${cx - 1.5} ${cy - 5.1} ${cx + 0.9} ${cy - 8.9} ${cx + 4.4} ${cy - 11}Z`,
      fill: "#C4B5FD",
      stroke: "#DDD6FE",
      "stroke-width": "1.2",
    })
  );
}

function createWeatherIconSvg(iconType, isDay = true) {
  const svg = createSvgElement("svg", {
    viewBox: "0 0 64 64",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    "aria-hidden": "true",
  });

  switch (iconType) {
    case "clear":
      if (isDay) {
        addSunDisc(svg, 32, 32, 12, true);
      } else {
        addMoonCrescent(svg, 30, 30);
        svg.appendChild(createSvgElement("circle", { cx: 47, cy: 19, r: 1.8, fill: "#7DD3FC" }));
        svg.appendChild(createSvgElement("circle", { cx: 18, cy: 20, r: 1.3, fill: "#DDD6FE" }));
      }
      break;

    case "mostly-clear":
    case "partly-cloudy":
      if (isDay) {
        addSunDisc(svg, 22, 22, 8.5, true);
      } else {
        addMoonCrescent(svg, 20, 22);
      }
      addCloudShape(svg, "rgba(226, 232, 240, 0.92)", "#7DD3FC", 5);
      break;

    case "overcast":
      addCloudShape(svg, "rgba(148, 163, 184, 0.45)", "#64748B", -3);
      addCloudShape(svg, "rgba(203, 213, 225, 0.88)", "#94A3B8", 5);
      break;

    case "fog":
      addCloudShape(svg, "rgba(203, 213, 225, 0.72)", "#94A3B8", -4);
      [44, 50, 56].forEach((y, idx) => {
        svg.appendChild(
          createSvgElement("line", {
            x1: idx === 1 ? 14 : 10,
            y1: y,
            x2: idx === 1 ? 54 : 50,
            y2: y,
            stroke: "#7DD3FC",
            "stroke-width": "2.6",
            "stroke-linecap": "round",
            opacity: "0.85",
          })
        );
      });
      break;

    case "drizzle":
      addCloudShape(svg, "rgba(203, 213, 225, 0.9)", "#7DD3FC", -2);
      [22, 32, 42].forEach((x) => {
        svg.appendChild(
          createSvgElement("circle", {
            cx: x,
            cy: 49,
            r: 2.1,
            fill: "#38BDF8",
          })
        );
        svg.appendChild(
          createSvgElement("circle", {
            cx: x - 3,
            cy: 55,
            r: 1.8,
            fill: "#7DD3FC",
          })
        );
      });
      break;

    case "rain":
    case "showers":
      addCloudShape(svg, "rgba(203, 213, 225, 0.92)", "#38BDF8", -3);
      [21, 31, 41].forEach((x, idx) => {
        svg.appendChild(
          createSvgElement("line", {
            x1: x,
            y1: 45,
            x2: x - 4,
            y2: idx === 1 ? 56 : 54,
            stroke: "#38BDF8",
            "stroke-width": "2.8",
            "stroke-linecap": "round",
          })
        );
      });
      break;

    case "freezing-rain":
      addCloudShape(svg, "rgba(203, 213, 225, 0.9)", "#60A5FA", -3);
      svg.appendChild(
        createSvgElement("line", {
          x1: 22,
          y1: 45,
          x2: 19,
          y2: 54,
          stroke: "#38BDF8",
          "stroke-width": "2.6",
          "stroke-linecap": "round",
        })
      );
      svg.appendChild(
        createSvgElement("circle", { cx: 33, cy: 51, r: 2.8, fill: "#BAE6FD" })
      );
      svg.appendChild(
        createSvgElement("line", {
          x1: 43,
          y1: 45,
          x2: 40,
          y2: 54,
          stroke: "#38BDF8",
          "stroke-width": "2.6",
          "stroke-linecap": "round",
        })
      );
      break;

    case "snow":
      addCloudShape(svg, "rgba(226, 232, 240, 0.94)", "#BAE6FD", -3);
      [21, 32, 43].forEach((x, idx) => {
        const y = idx === 1 ? 53 : 49;
        svg.appendChild(
          createSvgElement("circle", {
            cx: x,
            cy: y,
            r: 2.5,
            fill: "#E0F2FE",
          })
        );
      });
      break;

    case "thunderstorm":
    case "hail":
      addCloudShape(svg, "rgba(148, 163, 184, 0.85)", "#A855F7", -4);
      svg.appendChild(
        createSvgElement("polygon", {
          points: "34,40 26,50 32,50 29,59 40,47 34,47",
          fill: "#FACC15",
          stroke: "#FEF08A",
          "stroke-width": "0.8",
          "stroke-linejoin": "round",
        })
      );
      if (iconType === "hail") {
        svg.appendChild(createSvgElement("circle", { cx: 20, cy: 51, r: 2.5, fill: "#E0F2FE" }));
        svg.appendChild(createSvgElement("circle", { cx: 45, cy: 52, r: 2.5, fill: "#E0F2FE" }));
      }
      break;

    default:
      addCloudShape(svg, "rgba(226, 232, 240, 0.9)", "#7DD3FC", 0);
      break;
  }

  return svg;
}

/* ==========================================================================
   LocalStorage Persistence
   ========================================================================== */

function readStorageJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStorageJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors in restricted/private environments
  }
}

function loadPreferences() {
  const savedUnit = readStorageJson(STORAGE_KEYS.UNIT, "C");
  appState.unit = savedUnit === "F" ? "F" : "C";

  const savedRecent = readStorageJson(STORAGE_KEYS.RECENT_CITIES, []);
  if (Array.isArray(savedRecent)) {
    appState.recentCities = savedRecent
      .filter(
        (item) =>
          item &&
          typeof item.name === "string" &&
          typeof item.latitude === "number" &&
          typeof item.longitude === "number"
      )
      .slice(0, MAX_RECENT_CITIES);
  }
}

function saveRecentCity(location) {
  if (!location || location.isCurrentPosition || !location.name) return;

  const normalizedKey = `${location.name.toLowerCase()}|${(location.country || "").toLowerCase()}`;
  const filtered = appState.recentCities.filter((item) => {
    const itemKey = `${item.name.toLowerCase()}|${(item.country || "").toLowerCase()}`;
    return itemKey !== normalizedKey;
  });

  const entry = {
    name: location.name,
    country: location.country || "",
    admin1: location.admin1 || "",
    latitude: location.latitude,
    longitude: location.longitude,
  };

  appState.recentCities = [entry, ...filtered].slice(0, MAX_RECENT_CITIES);
  writeStorageJson(STORAGE_KEYS.RECENT_CITIES, appState.recentCities);
  writeStorageJson(STORAGE_KEYS.LAST_CITY, entry);
  renderRecentSearches();
}

function clearRecentHistory() {
  appState.recentCities = [];
  try {
    window.localStorage.removeItem(STORAGE_KEYS.RECENT_CITIES);
    window.localStorage.removeItem(STORAGE_KEYS.LAST_CITY);
  } catch {
    // Ignore storage errors
  }
  renderRecentSearches();
  setSearchFeedback("Recent city history cleared.", "info");
}

/* ==========================================================================
   UI State Transitions & DOM Rendering
   ========================================================================== */

function setLiveStatus(statusKind, text) {
  dom.liveStatusBadge.classList.remove(
    "status-standby",
    "status-loading",
    "status-live",
    "status-error"
  );
  dom.liveStatusBadge.classList.add(`status-${statusKind}`);
  dom.liveStatusText.textContent = text;
}

function setSearchFeedback(message = "", kind = "info") {
  dom.searchFeedback.textContent = message;
  dom.searchFeedback.classList.remove("is-error", "is-success");
  if (kind === "error" && message) {
    dom.searchFeedback.classList.add("is-error");
  } else if (kind === "success" && message) {
    dom.searchFeedback.classList.add("is-success");
  }
}

function setControlsDisabled(disabled) {
  appState.isLoading = disabled;
  dom.searchBtn.disabled = disabled;
  dom.locationBtn.disabled = disabled;
  dom.searchBtn.setAttribute("aria-busy", String(disabled));

  const btnLabel = dom.searchBtn.querySelector(".btn-label");
  if (btnLabel) {
    btnLabel.textContent = disabled ? "Searching..." : "Search";
  }
}

function showViewState(viewName) {
  dom.emptyState.hidden = viewName !== "empty";
  dom.loadingState.hidden = viewName !== "loading";
  dom.errorState.hidden = viewName !== "error";
  dom.weatherContent.hidden = viewName !== "success";
}

function applyDynamicAppearance(themeClass, isDay) {
  const themeClasses = [
    "theme-default",
    "theme-clear",
    "theme-cloudy",
    "theme-fog",
    "theme-rain",
    "theme-snow",
    "theme-storm",
    "is-day",
    "is-night",
  ];

  dom.body.classList.remove(...themeClasses);
  dom.body.classList.add(themeClass || "theme-default");
  dom.body.classList.add(isDay ? "is-day" : "is-night");
}

function renderHeaderDate() {
  const now = new Date();
  dom.currentDate.dateTime = now.toISOString().split("T")[0];
  dom.currentDate.textContent = now.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function updateUnitButtons() {
  const isCelsius = appState.unit === "C";
  dom.unitCelsiusBtn.classList.toggle("active", isCelsius);
  dom.unitCelsiusBtn.setAttribute("aria-pressed", String(isCelsius));
  dom.unitFahrenheitBtn.classList.toggle("active", !isCelsius);
  dom.unitFahrenheitBtn.setAttribute("aria-pressed", String(!isCelsius));
}

function renderRecentSearches() {
  dom.recentChipsList.replaceChildren();

  if (!appState.recentCities.length) {
    dom.recentSearchesSection.hidden = true;
    return;
  }

  dom.recentSearchesSection.hidden = false;

  appState.recentCities.forEach((city) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "recent-chip";
    chip.setAttribute(
      "aria-label",
      `Load weather for ${city.name}${city.country ? `, ${city.country}` : ""}`
    );

    const nameSpan = document.createElement("span");
    nameSpan.textContent = city.name;
    chip.appendChild(nameSpan);

    if (city.country) {
      const countrySpan = document.createElement("span");
      countrySpan.className = "recent-chip-country";
      countrySpan.textContent = city.country;
      chip.appendChild(countrySpan);
    }

    chip.addEventListener("click", () => {
      if (appState.isLoading) return;
      dom.cityInput.value = city.name;
      loadWeatherForLocation(city, { saveHistory: true });
    });

    dom.recentChipsList.appendChild(chip);
  });
}

function renderWeatherDashboard() {
  const { currentLocation, weatherData, unit } = appState;
  if (!currentLocation || !weatherData) return;

  const { current, daily } = weatherData;
  const isDay = current.is_day === 1;
  const conditionInfo = interpretWeatherCode(current.weather_code);

  // Dynamic visual appearance
  applyDynamicAppearance(conditionInfo.theme, isDay);

  // Location & Metadata (all rendered safely via textContent)
  dom.cityName.textContent = currentLocation.name;

  dom.dayNightBadge.textContent = isDay ? "Daytime" : "Nighttime";
  dom.dayNightBadge.classList.toggle("is-night-badge", !isDay);

  const regionParts = [];
  if (currentLocation.admin1 && currentLocation.admin1 !== currentLocation.name) {
    regionParts.push(currentLocation.admin1);
  }
  if (currentLocation.country) {
    regionParts.push(currentLocation.country);
  }
  dom.locationRegion.textContent =
    regionParts.length > 0
      ? regionParts.join(", ")
      : "Coordinates detected via browser geolocation";

  const tzLabel = weatherData.timezone || "Local Time";
  const tzAbbr = weatherData.timezone_abbreviation ? ` (${weatherData.timezone_abbreviation})` : "";
  dom.locationMeta.textContent = `${formatCoordinates(
    currentLocation.latitude,
    currentLocation.longitude
  )} • ${tzLabel}${tzAbbr}`;

  const updatedClock = formatLocationClockTime(current.time);
  dom.lastUpdated.textContent = `${updatedClock}${
    weatherData.timezone_abbreviation ? ` ${weatherData.timezone_abbreviation}` : ""
  }`;
  setLiveStatus("live", `Live • ${updatedClock}`);

  // Current Icon & Temperature
  dom.currentWeatherIcon.replaceChildren(createWeatherIconSvg(conditionInfo.icon, isDay));
  dom.currentTemp.textContent = String(convertTemperature(current.temperature_2m, unit));
  dom.currentTempUnit.textContent = `°${unit}`;
  dom.weatherCondition.textContent = conditionInfo.label;
  dom.feelsLikeTemp.textContent = formatTempWithUnit(current.apparent_temperature, unit);

  if (
    Array.isArray(daily.temperature_2m_max) &&
    Array.isArray(daily.temperature_2m_min) &&
    daily.temperature_2m_max.length > 0
  ) {
    const high = formatTempWithUnit(daily.temperature_2m_max[0], unit);
    const low = formatTempWithUnit(daily.temperature_2m_min[0], unit);
    dom.todayHighLow.textContent = `H: ${high}  /  L: ${low}`;
  } else {
    dom.todayHighLow.textContent = "";
  }

  // Atmospheric Metrics
  const humidity = Math.round(current.relative_humidity_2m);
  const wind = Math.round(current.wind_speed_10m);
  const precipitation = Number(current.precipitation ?? 0).toFixed(1);
  const pressure = Math.round(current.surface_pressure);

  dom.metricsTimezoneCaption.textContent = `Location timezone: ${tzLabel}`;
  dom.metricHumidity.textContent = `${humidity}%`;
  dom.metricHumidityNote.textContent = describeHumidity(humidity);

  dom.metricWind.textContent = `${wind} km/h`;
  dom.metricWindNote.textContent = describeWind(wind);

  dom.metricPrecipitation.textContent = `${precipitation} mm`;
  dom.metricPrecipitationNote.textContent = describePrecipitation(Number(precipitation));

  dom.metricPressure.textContent = `${pressure} hPa`;
  dom.metricPressureNote.textContent = describePressure(pressure);

  // Sunrise & Sunset in location timezone
  const sunriseRaw = Array.isArray(daily.sunrise) ? daily.sunrise[0] : null;
  const sunsetRaw = Array.isArray(daily.sunset) ? daily.sunset[0] : null;
  dom.metricSunrise.textContent = formatLocationClockTime(sunriseRaw);
  dom.metricSunset.textContent = formatLocationClockTime(sunsetRaw);
  dom.solarTimezoneNote.textContent = `Local solar schedule${tzAbbr}`;

  // Weather Insights
  renderInsights(current, daily);

  // Five-Day Forecast
  renderFiveDayForecast(daily, unit);

  showViewState("success");
}

function renderInsights(current, daily) {
  dom.insightsList.replaceChildren();
  const insights = generateWeatherInsights(current, daily);

  insights.forEach((item) => {
    const li = document.createElement("li");
    li.className = "insight-item";

    const dot = document.createElement("span");
    dot.className = "insight-indicator";
    dot.setAttribute("aria-hidden", "true");

    const body = document.createElement("div");
    body.className = "insight-body";

    const title = document.createElement("strong");
    title.className = "insight-title";
    title.textContent = item.title;

    const text = document.createElement("p");
    text.className = "insight-text";
    text.textContent = item.text;

    body.append(title, text);
    li.append(dot, body);
    dom.insightsList.appendChild(li);
  });
}

function renderFiveDayForecast(daily, unit) {
  dom.forecastGrid.replaceChildren();

  const count = Math.min(daily.time.length, API_CONFIG.FORECAST_DAYS);

  for (let i = 0; i < count; i += 1) {
    const dateStr = daily.time[i];
    const weatherCode = daily.weather_code[i];
    const maxTempC = daily.temperature_2m_max[i];
    const minTempC = daily.temperature_2m_min[i];

    const condition = interpretWeatherCode(weatherCode);
    const { dayName, calendarDate } = formatForecastDateParts(dateStr, i);

    const card = document.createElement("article");
    card.className = "forecast-card glass-card";

    const dayEl = document.createElement("h3");
    dayEl.className = "forecast-day";
    dayEl.textContent = dayName;

    const dateEl = document.createElement("p");
    dateEl.className = "forecast-date";
    dateEl.textContent = calendarDate;

    const iconWrap = document.createElement("div");
    iconWrap.className = "forecast-icon";
    iconWrap.appendChild(createWeatherIconSvg(condition.icon, true));

    const condEl = document.createElement("p");
    condEl.className = "forecast-condition";
    condEl.textContent = condition.label;

    const tempsRow = document.createElement("div");
    tempsRow.className = "forecast-temps";

    const highBox = document.createElement("div");
    highBox.className = "temp-high";
    const highLabel = document.createElement("span");
    highLabel.className = "temp-range-label";
    highLabel.textContent = "High";
    const highVal = document.createElement("strong");
    highVal.className = "temp-high-val";
    highVal.textContent = formatTempWithUnit(maxTempC, unit);
    highBox.append(highLabel, highVal);

    const lowBox = document.createElement("div");
    lowBox.className = "temp-low";
    const lowLabel = document.createElement("span");
    lowLabel.className = "temp-range-label";
    lowLabel.textContent = "Low";
    const lowVal = document.createElement("strong");
    lowVal.className = "temp-low-val";
    lowVal.textContent = formatTempWithUnit(minTempC, unit);
    lowBox.append(lowLabel, lowVal);

    tempsRow.append(highBox, lowBox);
    card.append(dayEl, dateEl, iconWrap, condEl, tempsRow);
    dom.forecastGrid.appendChild(card);
  }
}

/* ==========================================================================
   Request Orchestration with AbortController (No Stale Overwrites)
   ========================================================================== */

function startManagedRequest(loadingHeading, loadingSubtext) {
  if (appState.activeAbortController) {
    appState.activeAbortController.abort();
  }

  const controller = new AbortController();
  appState.activeAbortController = controller;
  appState.activeRequestId += 1;
  const requestId = appState.activeRequestId;

  setControlsDisabled(true);
  setLiveStatus("loading", "Syncing...");
  dom.loadingTitle.textContent = loadingHeading;
  dom.loadingDescription.textContent = loadingSubtext;
  showViewState("loading");

  return { controller, requestId };
}

function handleRequestError(error, requestId) {
  if (error && error.name === "AbortError") {
    return;
  }
  if (requestId !== appState.activeRequestId) {
    return;
  }

  const title =
    error instanceof WeatherAppError ? error.title : "Unable to load weather";
  const message =
    error instanceof WeatherAppError
      ? error.message
      : "An unexpected error occurred while loading weather data. Please try again.";

  dom.errorTitle.textContent = title;
  dom.errorMessage.textContent = message;
  setLiveStatus("error", "Unavailable");
  setSearchFeedback(message, "error");
  showViewState("error");
}

async function searchCityWeather(cityQuery) {
  const validation = validateCityInput(cityQuery);
  if (!validation.valid) {
    setSearchFeedback(validation.message, "error");
    dom.cityInput.focus();
    return;
  }

  const cleanCity = validation.value;
  setSearchFeedback("");
  appState.lastRetryAction = () => searchCityWeather(cleanCity);

  const { controller, requestId } = startManagedRequest(
    `Locating ${cleanCity}...`,
    "Resolving city coordinates and fetching live Open-Meteo telemetry."
  );

  try {
    const location = await geocodeCity(cleanCity, controller.signal);
    if (requestId !== appState.activeRequestId) return;

    dom.loadingTitle.textContent = `Loading weather for ${location.name}...`;
    const forecast = await fetchWeatherForecast(
      location.latitude,
      location.longitude,
      controller.signal
    );
    if (requestId !== appState.activeRequestId) return;

    appState.currentLocation = location;
    appState.weatherData = forecast;

    saveRecentCity(location);
    renderWeatherDashboard();
    setSearchFeedback(
      `Showing live weather for ${location.name}${
        location.country ? `, ${location.country}` : ""
      }.`,
      "success"
    );
  } catch (error) {
    handleRequestError(error, requestId);
  } finally {
    if (requestId === appState.activeRequestId) {
      setControlsDisabled(false);
    }
  }
}

async function loadWeatherForLocation(location, { saveHistory = true } = {}) {
  setSearchFeedback("");
  appState.lastRetryAction = () =>
    loadWeatherForLocation(location, { saveHistory });

  const { controller, requestId } = startManagedRequest(
    `Loading weather for ${location.name}...`,
    "Fetching live atmospheric readings and five-day outlook from Open-Meteo."
  );

  try {
    const forecast = await fetchWeatherForecast(
      location.latitude,
      location.longitude,
      controller.signal
    );
    if (requestId !== appState.activeRequestId) return;

    appState.currentLocation = location;
    appState.weatherData = forecast;

    if (saveHistory) {
      saveRecentCity(location);
    }
    renderWeatherDashboard();
    setSearchFeedback(
      `Updated live weather for ${location.name}${
        location.country ? `, ${location.country}` : ""
      }.`,
      "success"
    );
  } catch (error) {
    handleRequestError(error, requestId);
  } finally {
    if (requestId === appState.activeRequestId) {
      setControlsDisabled(false);
    }
  }
}

function handleUseMyLocation() {
  if (appState.isLoading) return;

  if (!("geolocation" in navigator)) {
    setSearchFeedback(
      "Geolocation is not supported by your browser. Please search by city name.",
      "error"
    );
    return;
  }

  setSearchFeedback("Requesting browser location permission...");
  setControlsDisabled(true);
  setLiveStatus("loading", "Locating...");

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;
      const geoLocationObj = {
        name: "Current Location",
        country: "",
        admin1: "",
        latitude,
        longitude,
        isCurrentPosition: true,
      };
      await loadWeatherForLocation(geoLocationObj, { saveHistory: false });
    },
    (geoError) => {
      setControlsDisabled(false);
      setLiveStatus(appState.weatherData ? "live" : "standby", appState.weatherData ? `Live • ${dom.lastUpdated.textContent}` : "Standby");

      let message = "Unable to retrieve your location. Please search by city name.";
      if (geoError.code === 1) {
        message =
          "Location access was denied. You can still search any city manually above.";
      } else if (geoError.code === 2) {
        message =
          "Your position is currently unavailable. Please search for a city manually.";
      } else if (geoError.code === 3) {
        message =
          "Location request timed out. Please try again or enter a city name.";
      }
      setSearchFeedback(message, "error");
    },
    {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 300000,
    }
  );
}

/* ==========================================================================
   Event Listeners & Initialization
   ========================================================================== */

function handleUnitSwitch(newUnit) {
  if (appState.unit === newUnit) return;
  appState.unit = newUnit;
  writeStorageJson(STORAGE_KEYS.UNIT, newUnit);
  updateUnitButtons();

  // Re-render temperatures immediately without refetching from API
  if (appState.weatherData && appState.currentLocation) {
    renderWeatherDashboard();
  }
}

function bindEvents() {
  dom.searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (appState.isLoading) return;
    searchCityWeather(dom.cityInput.value);
  });

  dom.locationBtn.addEventListener("click", handleUseMyLocation);

  dom.unitCelsiusBtn.addEventListener("click", () => handleUnitSwitch("C"));
  dom.unitFahrenheitBtn.addEventListener("click", () => handleUnitSwitch("F"));

  dom.clearHistoryBtn.addEventListener("click", clearRecentHistory);

  dom.retryBtn.addEventListener("click", () => {
    if (typeof appState.lastRetryAction === "function") {
      appState.lastRetryAction();
    } else {
      showViewState(appState.weatherData ? "success" : "empty");
    }
  });

  dom.dismissErrorBtn.addEventListener("click", () => {
    setSearchFeedback("");
    if (appState.weatherData) {
      showViewState("success");
      setLiveStatus("live", `Live • ${dom.lastUpdated.textContent}`);
    } else {
      showViewState("empty");
      setLiveStatus("standby", "Standby");
    }
    dom.cityInput.focus();
  });

  document.querySelectorAll(".quick-city-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (appState.isLoading) return;
      const city = chip.dataset.city;
      if (city) {
        dom.cityInput.value = city;
        searchCityWeather(city);
      }
    });
  });
}

function initDashboard() {
  renderHeaderDate();
  loadPreferences();
  updateUnitButtons();
  renderRecentSearches();
  bindEvents();

  const lastCity = readStorageJson(STORAGE_KEYS.LAST_CITY, null);
  if (
    lastCity &&
    typeof lastCity.name === "string" &&
    typeof lastCity.latitude === "number" &&
    typeof lastCity.longitude === "number"
  ) {
    dom.cityInput.value = lastCity.name;
    loadWeatherForLocation(lastCity, { saveHistory: false });
  } else {
    setLiveStatus("standby", "Standby");
    showViewState("empty");
  }
}

document.addEventListener("DOMContentLoaded", initDashboard);
