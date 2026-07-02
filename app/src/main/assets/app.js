// State Management
let map = null;
let mapMarker = null;
let timeInterval = null;
let currentCityData = null;
let debounceTimeout = null;

// Preset cities for Random explorer
const PRESET_CITIES = [
  "Reykjavik", "Cairo", "Rio de Janeiro", "Tokyo", "Cape Town", 
  "Vancouver", "Bangkok", "Rome", "Sydney", "Mumbai", 
  "New York", "Paris", "Casablanca", "Zermatt", "Honolulu"
];

// Weather Mapping (WMO Codes)
const WEATHER_PROFILES = {
  0: { label: "Clear Sky", icon: "sun", color: "#f59e0b", rgb: "245, 158, 11" },
  1: { label: "Mainly Clear", icon: "cloud-sun", color: "#fba825", rgb: "251, 168, 37" },
  2: { label: "Partly Cloudy", icon: "cloud", color: "#a855f7", rgb: "168, 85, 247" },
  3: { label: "Overcast", icon: "cloud", color: "#64748b", rgb: "100, 116, 139" },
  45: { label: "Fog", icon: "cloud-fog", color: "#94a3b8", rgb: "148, 163, 184" },
  48: { label: "Depositing Rime Fog", icon: "cloud-fog", color: "#94a3b8", rgb: "148, 163, 184" },
  51: { label: "Light Drizzle", icon: "cloud-drizzle", color: "#3b82f6", rgb: "59, 130, 246" },
  53: { label: "Moderate Drizzle", icon: "cloud-drizzle", color: "#3b82f6", rgb: "59, 130, 246" },
  55: { label: "Dense Drizzle", icon: "cloud-drizzle", color: "#2563eb", rgb: "37, 99, 235" },
  61: { label: "Slight Rain", icon: "cloud-rain", color: "#3b82f6", rgb: "59, 130, 246" },
  63: { label: "Moderate Rain", icon: "cloud-rain", color: "#2563eb", rgb: "37, 99, 235" },
  65: { label: "Heavy Rain", icon: "cloud-rain", color: "#1d4ed8", rgb: "29, 78, 216" },
  71: { label: "Slight Snowfall", icon: "snowflake", color: "#06b6d4", rgb: "6, 182, 212" },
  73: { label: "Moderate Snowfall", icon: "snowflake", color: "#06b6d4", rgb: "6, 182, 212" },
  75: { label: "Heavy Snowfall", icon: "snowflake", color: "#0891b2", rgb: "8, 145, 178" },
  77: { label: "Snow Grains", icon: "snowflake", color: "#0891b2", rgb: "8, 145, 178" },
  80: { label: "Slight Rain Showers", icon: "cloud-lightning", color: "#6366f1", rgb: "99, 102, 241" },
  81: { label: "Moderate Rain Showers", icon: "cloud-lightning", color: "#6366f1", rgb: "99, 102, 241" },
  82: { label: "Violent Rain Showers", icon: "cloud-lightning", color: "#4f46e5", rgb: "79, 70, 229" },
  85: { label: "Slight Snow Showers", icon: "snowflake", color: "#06b6d4", rgb: "6, 182, 212" },
  86: { label: "Heavy Snow Showers", icon: "snowflake", color: "#0891b2", rgb: "8, 145, 178" },
  95: { label: "Thunderstorm", icon: "cloud-lightning", color: "#ef4444", rgb: "239, 68, 68" },
  96: { label: "Thunderstorm with Hail", icon: "cloud-lightning", color: "#ef4444", rgb: "239, 68, 68" },
  99: { label: "Severe Thunderstorm", icon: "cloud-lightning", color: "#b91c1c", rgb: "185, 28, 28" }
};

// Initialize Application Elements
document.addEventListener("DOMContentLoaded", () => {
  lucide.createIcons();
  setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
  const searchInput = document.getElementById("city-search");
  const searchBtn = document.getElementById("search-btn");
  const clearBtn = document.getElementById("clear-search");
  const randomBtn = document.getElementById("random-btn");
  const errorBackBtn = document.getElementById("error-back-btn");
  
  // Search action on click
  searchBtn.addEventListener("click", () => {
    const query = searchInput.value.trim();
    if (query) exploreCity(query);
  });

  // Search action on Enter key
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const query = searchInput.value.trim();
      if (query) {
        exploreCity(query);
        hideSuggestions();
      }
    }
  });

  // Autocomplete suggestions on input
  searchInput.addEventListener("input", () => {
    const query = searchInput.value.trim();
    if (query.length > 0) {
      clearBtn.classList.remove("hidden");
    } else {
      clearBtn.classList.add("hidden");
    }

    clearTimeout(debounceTimeout);
    debounceTimeout = setTimeout(() => {
      handleAutocomplete(query);
    }, 300);
  });

  // Clear search input
  clearBtn.addEventListener("click", () => {
    searchInput.value = "";
    clearBtn.classList.add("hidden");
    hideSuggestions();
    searchInput.focus();
  });

  // Close suggestions when clicking outside
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-container")) {
      hideSuggestions();
    }
  });

  // Popular Cities Badges
  document.querySelectorAll(".popular-btn[data-city]").forEach(btn => {
    btn.addEventListener("click", () => {
      exploreCity(btn.getAttribute("data-city"));
    });
  });

  // Random Button
  randomBtn.addEventListener("click", () => {
    const randomIndex = Math.floor(Math.random() * PRESET_CITIES.length);
    exploreCity(PRESET_CITIES[randomIndex]);
  });

  // Error screen return button
  errorBackBtn.addEventListener("click", showWelcomeState);
}

// Show/Hide Suggestions UI
function hideSuggestions() {
  const dropdown = document.getElementById("suggestions-dropdown");
  dropdown.classList.add("hidden");
  dropdown.innerHTML = "";
}

// Handle Autocomplete Fetch & Render
async function handleAutocomplete(query) {
  const dropdown = document.getElementById("suggestions-dropdown");
  if (query.length < 2) {
    hideSuggestions();
    return;
  }

  try {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
    const data = await response.json();
    
    if (!data.results || data.results.length === 0) {
      hideSuggestions();
      return;
    }

    dropdown.innerHTML = "";
    dropdown.classList.remove("hidden");

    data.results.forEach(city => {
      const item = document.createElement("div");
      item.className = "suggestion-item";
      
      const region = city.admin1 ? `, ${city.admin1}` : "";
      const country = city.country ? `, ${city.country}` : "";
      
      item.innerHTML = `
        <div>
          <span class="city-name">${city.name}</span>
          <span class="city-details">${region}${country}</span>
        </div>
        <span class="city-details" style="font-size:0.7rem;">${city.latitude.toFixed(2)}, ${city.longitude.toFixed(2)}</span>
      `;

      item.addEventListener("click", () => {
        document.getElementById("city-search").value = city.name;
        exploreCity(city.name, city);
        hideSuggestions();
      });

      dropdown.appendChild(item);
    });
  } catch (error) {
    console.error("Geocoding Autocomplete Error:", error);
  }
}

// Core City Discovery Orchestration
async function exploreCity(cityName, predefinedGeocode = null) {
  showLoadingState();
  let geocode = predefinedGeocode;

  try {
    // 1. Resolve coordinates if not provided from autocomplete
    if (!geocode) {
      const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`);
      const geoData = await geoResponse.json();
      
      if (!geoData.results || geoData.results.length === 0) {
        throw new Error("City coordinates could not be resolved");
      }
      geocode = geoData.results[0];
    }

    currentCityData = geocode;
    const { latitude, longitude, timezone, name, country, country_code, elevation, admin1, population } = geocode;

    // 2. Fetch Meteorological Forecast and Wikipedia details in parallel
    const [weatherData, wikiData] = await Promise.all([
      fetchWeather(latitude, longitude, timezone),
      fetchWikipediaDetails(name, country)
    ]);

    // 3. Update the visual theme & page content
    updateAccentColor(weatherData.current.weather_code, weatherData.current.is_day);
    renderDashboard(geocode, weatherData, wikiData);
    
    // 4. Update the leaf-let map view
    updateMap(latitude, longitude, name, country);

    showDashboardState();
  } catch (error) {
    console.error("Explore City Failure:", error);
    showErrorState(cityName);
  }
}

// Fetch Weather Data
async function fetchWeather(lat, lon, timezone) {
  const tzParam = timezone ? encodeURIComponent(timezone) : "auto";
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=${tzParam}`;
  
  const response = await fetch(url);
  if (!response.ok) throw new Error("Weather metrics query failed");
  return await response.json();
}

// Fetch Wikipedia details with fallback pipeline
async function fetchWikipediaDetails(cityName, countryName) {
  const cleanName = cityName.trim();
  const searchQueries = [
    `${cleanName}, ${countryName}`,
    cleanName,
    `${cleanName} (city)`
  ];

  for (const query of searchQueries) {
    try {
      const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        if (data.type === "standard") {
          return data;
        }
      }
    } catch (e) {
      console.warn("Wikipedia path failed for query:", query, e);
    }
  }

  // Fallback to MediaWiki search API
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanName + " " + countryName)}&format=json&origin=*`;
    const searchRes = await fetch(searchUrl);
    const searchData = await searchRes.json();
    
    if (searchData.query && searchData.query.search.length > 0) {
      const pageTitle = searchData.query.search[0].title;
      const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`;
      const summaryRes = await fetch(summaryUrl);
      if (summaryRes.ok) {
        return await summaryRes.json();
      }
    }
  } catch (e) {
    console.warn("Wikipedia search fallback failed:", e);
  }

  return {
    extract: `${cityName} is a located in ${countryName}. Detailed historical data is available on Wikipedia.`,
    content_urls: { desktop: { page: `https://en.wikipedia.org/wiki/${encodeURIComponent(cityName)}` } },
    originalimage: null
  };
}

// Dynamically override CSS layout variables based on weather/daytime
function updateAccentColor(wmoCode, isDay) {
  const profile = WEATHER_PROFILES[wmoCode] || { label: "Unknown", icon: "help-circle", color: "#3b82f6", rgb: "59, 130, 246" };
  
  let finalColor = profile.color;
  let finalRgb = profile.rgb;

  // Overwrite if it is night time
  if (isDay === 0) {
    finalColor = "#7c3aed"; // Violet
    finalRgb = "124, 58, 237";
  }

  document.documentElement.style.setProperty("--accent", finalColor);
  document.documentElement.style.setProperty("--accent-rgb", finalRgb);
}

// Render Dashboard UI
function renderDashboard(geocode, weather, wiki) {
  const { name, country, country_code, elevation, admin1, population, latitude, longitude, timezone } = geocode;
  
  // Hero Image background
  const heroCard = document.getElementById("city-hero");
  if (wiki.originalimage && wiki.originalimage.source) {
    heroCard.style.backgroundImage = `url('${wiki.originalimage.source}')`;
  } else {
    heroCard.style.backgroundImage = ""; // uses fallback css gradient
  }

  // Badges & Headers
  document.getElementById("country-badge").textContent = country_code || "INT";
  document.getElementById("region-text").textContent = [admin1, country].filter(Boolean).join(", ");
  document.getElementById("city-title").textContent = name;
  document.getElementById("city-coords").innerHTML = `<i data-lucide="map-pin"></i> ${latitude.toFixed(4)}° N, ${longitude.toFixed(4)}° E`;

  // Update Clock
  startLocalClock(timezone);

  // Current Weather Details
  const current = weather.current;
  const weatherProfile = WEATHER_PROFILES[current.weather_code] || { label: "Unspecified", icon: "cloud", color: "#3b82f6" };
  
  document.getElementById("current-temp").textContent = `${Math.round(current.temperature_2m)}°C`;
  document.getElementById("weather-desc").textContent = weatherProfile.label;
  document.getElementById("feels-like-temp").textContent = `${Math.round(current.apparent_temperature)}°C`;
  document.getElementById("weather-humidity").textContent = `${current.relative_humidity_2m}%`;
  document.getElementById("weather-wind").textContent = `${current.wind_speed_10m} km/h`;
  
  // Sunrise / Sunset Formatting
  const formatTime = (isoString) => {
    if (!isoString) return "--:--";
    const date = new Date(isoString);
    return date.toLocaleTimeString("en-US", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
  };
  document.getElementById("weather-sunrise").textContent = formatTime(weather.daily.sunrise[0]);
  document.getElementById("weather-sunset").textContent = formatTime(weather.daily.sunset[0]);

  // Weather Icon swapping
  const iconContainer = document.getElementById("weather-icon-large");
  iconContainer.innerHTML = `<i data-lucide="${weatherProfile.icon}" style="width: 54px; height: 54px;"></i>`;

  // 5-Day Forecast Grid
  const forecastGrid = document.getElementById("forecast-grid");
  forecastGrid.innerHTML = "";
  
  for (let i = 0; i < 5; i++) {
    const maxT = Math.round(weather.daily.temperature_2m_max[i]);
    const minT = Math.round(weather.daily.temperature_2m_min[i]);
    const wCode = weather.daily.weather_code[i];
    const itemProfile = WEATHER_PROFILES[wCode] || { label: "Cloudy", icon: "cloud" };
    
    // Format forecast day name
    const forecastDate = new Date(weather.daily.time[i]);
    const dayLabel = i === 0 ? "Today" : forecastDate.toLocaleDateString("en-US", { weekday: "short" });

    const fItem = document.createElement("div");
    fItem.className = "forecast-item";
    fItem.innerHTML = `
      <span class="forecast-day">${dayLabel}</span>
      <div class="forecast-icon"><i data-lucide="${itemProfile.icon}"></i></div>
      <div class="forecast-temp">
        <span class="max-t">${maxT}°</span>
        <span class="min-t">${minT}°</span>
      </div>
    `;
    forecastGrid.appendChild(fItem);
  }

  // Key Stats Section
  document.getElementById("stat-population").textContent = population ? Number(population).toLocaleString() : "No data";
  document.getElementById("stat-elevation").textContent = elevation !== undefined ? `${elevation} m` : "Sea level";
  document.getElementById("stat-country").textContent = country || "Territory";
  document.getElementById("stat-country-code").textContent = `${country || ""} (${country_code || "N/A"})`;
  document.getElementById("stat-coordinates").textContent = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

  // Wikipedia Summary Section
  document.getElementById("wiki-text").textContent = wiki.extract || "No encyclopedia snippet found for this city.";
  const wikiLink = document.getElementById("wiki-link");
  if (wiki.content_urls && wiki.content_urls.desktop) {
    wikiLink.href = wiki.content_urls.desktop.page;
    wikiLink.classList.remove("hidden");
  } else {
    wikiLink.classList.add("hidden");
  }

  // Redraw/Recreate Lucide Icons
  lucide.createIcons();
}

// Clock updates utilizing local offset timezone
function startLocalClock(timezone) {
  if (timeInterval) clearInterval(timeInterval);

  const updateClock = () => {
    const optionsTime = { timeZone: timezone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true };
    const optionsDate = { timeZone: timezone, weekday: "long", month: "long", day: "numeric" };
    
    const now = new Date();
    document.getElementById("local-time").textContent = now.toLocaleTimeString("en-US", optionsTime);
    document.getElementById("local-date").textContent = now.toLocaleDateString("en-US", optionsDate);
  };

  updateClock();
  timeInterval = setInterval(updateClock, 1000);
  document.getElementById("timezone-text").textContent = timezone || "UTC";
}

// Leaflet GIS Map Redraw Handler
function updateMap(lat, lon, cityName, countryName) {
  const mapContainer = document.getElementById("city-map");
  
  // Create or update Leaflet Map
  if (!map) {
    map = L.map("city-map", {
      zoomControl: true,
      scrollWheelZoom: false
    });
    
    // Add dark themed basemap from CartoDB
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(map);
  }

  // Set map view center
  map.setView([lat, lon], 12);

  // Remove previous marker
  if (mapMarker) {
    map.removeLayer(mapMarker);
  }

  // Create new marker with custom icon styling
  const customIcon = L.divIcon({
    className: 'custom-map-marker',
    html: `<div style="background: var(--accent); width: 14px; height: 14px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 10px var(--accent);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7]
  });

  mapMarker = L.marker([lat, lon], { icon: customIcon }).addTo(map);
  mapMarker.bindPopup(`<strong>${cityName}</strong><br/>${countryName}`).openPopup();

  // Force Leaflet redraw to prevent sizing bugs inside grid cells
  setTimeout(() => {
    map.invalidateSize();
  }, 200);
}

// UI State Toggles
function showWelcomeState() {
  document.getElementById("welcome-state").classList.remove("hidden");
  document.getElementById("loading-state").classList.add("hidden");
  document.getElementById("dashboard-content").classList.add("hidden");
  document.getElementById("error-state").classList.add("hidden");
  
  if (timeInterval) clearInterval(timeInterval);
}

function showLoadingState() {
  document.getElementById("welcome-state").classList.add("hidden");
  document.getElementById("loading-state").classList.remove("hidden");
  document.getElementById("dashboard-content").classList.add("hidden");
  document.getElementById("error-state").classList.add("hidden");
  
  if (timeInterval) clearInterval(timeInterval);
}

function showDashboardState() {
  document.getElementById("welcome-state").classList.add("hidden");
  document.getElementById("loading-state").classList.add("hidden");
  document.getElementById("dashboard-content").classList.remove("hidden");
  document.getElementById("error-state").classList.add("hidden");
}

function showErrorState(cityName) {
  document.getElementById("welcome-state").classList.add("hidden");
  document.getElementById("loading-state").classList.add("hidden");
  document.getElementById("dashboard-content").classList.add("hidden");
  
  const errorState = document.getElementById("error-state");
  errorState.classList.remove("hidden");
  
  document.getElementById("error-title").textContent = `"${cityName}" Not Found`;
  document.getElementById("error-desc").textContent = `We couldn't retrieve location, weather, or encyclopedia metrics for this location. Please check the spelling and try again.`;
  
  if (timeInterval) clearInterval(timeInterval);
}
