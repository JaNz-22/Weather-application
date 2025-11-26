console.log('Script.js is loading...');

// Inline config to avoid ES6 module issues
const USE_BACKEND_API = true;
const BACKEND_API_URL = '/api/';
const API_KEY = '';
const API_URL = '';

console.log('Config loaded successfully:', { USE_BACKEND_API, BACKEND_API_URL });

// ====== CONFIGS, FLAGS, & DOM CACHE ====== //

const DEBUG = true;
const loadedDom = {};
const refs = {
  mainTemp: null,
  location: null,
  description: null,
  lastUpdated: null,
  weatherIcon: null,
  stats: [],
  advisory: null,
  forecastCards: [],
  mostSearchedCards: [],
  popularWeatherCards: [],
  searchBtn: null,
  mainSearchBtn: null,
  cityInput: null,
  locationBtn: null,
  refreshBtn: null,
};

let currentCity = 'Manila';
let lastUpdatedIntervalId = null;
let mostSearchedDebounceTimeout = null;
let popularWeatherDebounceTimeout = null;

// ====== HELPER: DOM CACHE & SELECTION ===== //
function cacheDom() {
  // Mobile elements (existing)
  refs.mainTemp = document.getElementById('temperature');
  refs.location = document.getElementById('city-name');
  refs.description = document.getElementById('condition');
  refs.lastUpdated = document.getElementById('update-time');
  refs.weatherIcon = document.getElementById('weather-icon');
  refs.stats = [
    document.getElementById('humidity'),
    document.getElementById('wind'),
    document.getElementById('precipitation'),
    document.getElementById('uv-index')
  ];
  refs.advisory = document.querySelector('.card p.mb-0, .card p');
  refs.forecastCards = Array.from(document.querySelectorAll('#forecast-container .weather-card'));
  refs.mostSearchedCards = Array.from(document.querySelectorAll('.city-list-item'));
  refs.popularWeatherCards = Array.from(document.querySelectorAll('.city-card'));
  refs.searchBtn = document.getElementById('search-btn');
  refs.mainSearchBtn = document.getElementById('main-search-btn');
  refs.cityInput = document.getElementById('cityInput');
  refs.locationBtn = document.getElementById('locationBtn');
  refs.refreshBtn = document.getElementById('refresh-btn');

  // Desktop elements (new)
  refs.desktopMainTemp = document.getElementById('desktop-temperature');
  refs.desktopLocation = document.getElementById('desktop-city-name');
  refs.desktopDescription = document.getElementById('desktop-condition');
  refs.desktopLastUpdated = document.getElementById('desktop-update-time');
  refs.desktopWeatherIcon = document.getElementById('desktop-weather-icon');
  refs.desktopStats = [
    document.getElementById('desktop-humidity'),
    document.getElementById('desktop-wind'),
    document.getElementById('desktop-precipitation'),
    document.getElementById('desktop-uv-index')
  ];
  refs.desktopAdvisory = document.querySelector('.desktop-weather-section .advisory p');
  refs.desktopForecastCards = Array.from(document.querySelectorAll('#desktop-forecast-container .weather-card'));
  refs.desktopSearchBtn = document.getElementById('desktop-search-btn');
  refs.desktopMainSearchBtn = document.getElementById('desktop-main-search-btn');
  refs.desktopCityInput = document.getElementById('desktop-cityInput');
  refs.desktopLocationBtn = document.getElementById('desktop-locationBtn');
  refs.desktopRefreshBtn = document.getElementById('desktop-refresh-btn');
  
  // Debug logging
  log('DOM Cache Results:');
  log('- Temperature element:', refs.mainTemp);
  log('- Location element:', refs.location);
  log('- Description element:', refs.description);
  log('- Weather icon element:', refs.weatherIcon);
  log('- Stats elements:', refs.stats);
  log('- Search button:', refs.searchBtn);
}

// ====== LOGGER (DEBUG ONLY) ====== //
const log = (...args) => { if (DEBUG) console.log(...args); };

// ====== ERROR DISPLAY/REMOVAL ====== //
function showError(message) {
  log('Error:', message);

  let errEl = document.getElementById('error-message');
  if (!errEl) {
    errEl = document.createElement('div');
    errEl.id = 'error-message';
    errEl.className = 'alert alert-danger alert-dismissible fade show custom-error';
    document.body.appendChild(errEl);
  }
  errEl.innerHTML = `<strong>Error:</strong> ${message}
    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>`;
  errEl.classList.remove('hidden');

  // Auto-hide after 5s
  setTimeout(() => { if (errEl && errEl.parentNode) errEl.parentNode.removeChild(errEl); }, 5000);
}

// ========== LOADING STATE (class toggle) =========== //
function showLoadingState(isLoading) {
  const container = document.querySelector("#weather-main-container") || document.body;
  container.classList.toggle("loading", isLoading);
  // Optionally add/remove .loading-placeholder on explicit main elements
  const elements = [refs.mainTemp, refs.location, refs.description, refs.lastUpdated];
  elements.forEach(el => el && el.classList.toggle('loading-placeholder', isLoading));
}

// ========== UI UPDATE LOGIC =========== //
function updateUI(data) {
  try {
    log("updateUI received data:", data);
    // Data validation - handle both API response formats
    const current = data.current || data;
    const location = data.location || { name: currentCity };
    
    log("Updating UI elements...");
    log("- Current data:", current);
    log("- Location data:", location);
    
    // Update both mobile and desktop elements
    const locationElements = [refs.location, refs.desktopLocation].filter(el => el);
    locationElements.forEach(el => {
      el.textContent = location.name || currentCity;
    });

    const tempElements = [refs.mainTemp, refs.desktopMainTemp].filter(el => el);
    const temp = `${Math.round(current.temp_c || current.temperature || 0)}°C`;
    tempElements.forEach(el => {
      el.innerHTML = temp;
    });

    const descElements = [refs.description, refs.desktopDescription].filter(el => el);
    const condition = current.condition?.text || current.condition || 'Clear';
    descElements.forEach(el => {
      el.textContent = condition;
    });

    // Weather icon
    const iconElements = [refs.weatherIcon, refs.desktopWeatherIcon].filter(el => el);
    if (iconElements.length > 0 && current.condition) {
      const iconUrl = current.condition.icon || '/static/images/Sun.svg';
      const finalIconUrl = iconUrl.startsWith('http') ? iconUrl : `https:${iconUrl}`;
      iconElements.forEach(el => {
        el.src = finalIconUrl;
        el.alt = current.condition.text || 'Weather icon';
      });
    }

    // Main stats: humidity, wind, precipitation, uv-index
    log("Updating weather stats...");
    const allStatsArrays = [refs.stats, refs.desktopStats].filter(arr => arr && arr.length >= 4);

    if (allStatsArrays.length > 0) {
      const humidity = `${current.humidity || 0}%`;
      const wind = `${Math.round(current.wind_kph || current.wind_speed || 0)} km/h`;
      const precip = `${current.precip_mm || current.precipitation || 0} mm`;
      const uv = `${current.uv || 0}`;

      allStatsArrays.forEach(statsArray => {
        if (statsArray[0]) statsArray[0].innerHTML = humidity;
        if (statsArray[1]) statsArray[1].innerHTML = wind;
        if (statsArray[2]) statsArray[2].innerHTML = precip;
        if (statsArray[3]) statsArray[3].innerHTML = uv;
      });

      log("- Set humidity to:", humidity);
      log("- Set wind to:", wind);
      log("- Set precipitation to:", precip);
      log("- Set UV index to:", uv);
    } else {
      log("- ERROR: No valid stats arrays found");
    }
    
    // Last updated
    updateLastUpdatedTime(current.last_updated || null);
    // Advisory
    updateWeatherAdvisory(current);

    // Forecast is handled by HTML template's inline JavaScript
    // if (data.forecast && data.forecast.forecastday) {
    //   updateForecastCards(data.forecast.forecastday);
    // }

  } catch (err) {
    log("updateUI error:", err);
    showError("Failed to update weather display");
  }
}

// ================= FORECAST CARDS DRY =============
function updateForecastCards(forecastArr) {
  if (!Array.isArray(forecastArr)) return;

  // Update both mobile and desktop forecast containers
  const forecastContainers = [
    { cards: refs.forecastCards, container: '#forecast-container' },
    { cards: refs.desktopForecastCards, container: '#desktop-forecast-container' }
  ];

  forecastContainers.forEach(({ cards, container }) => {
    if (!cards || cards.length === 0) return;

    for (let idx = 0; idx < cards.length; idx++) {
      const card = cards[idx];
      const data = forecastArr[idx];
      if (!data || !card) {
        card && card.classList.add('hidden'); // Hide unused
        continue;
      }
      card.classList.remove('hidden');

      // Day name
      const date = new Date(data.date);
      const dayName = idx === 0 ? "Today" : date.toLocaleDateString("en-US", { weekday: "short" });
      const dayMonth = `${date.getDate()} ${date.toLocaleDateString("en-US", { month: "long" })}`;
      const dayNameEl = card.querySelector('.day .fw-semibold');
      const dateEl = card.querySelector('.day div:nth-child(2)');
      if (dayNameEl) dayNameEl.textContent = dayName;
      if (dateEl) dateEl.textContent = dayMonth;

      // Icon
      const iconEl = card.querySelector('.weather-icon');
      if (iconEl) {
        iconEl.src = data.day.condition.icon.startsWith("http") ? data.day.condition.icon : `https:${data.day.condition.icon}`;
        iconEl.alt = data.day.condition.text;
      }
      // Weather desc
      const descElements = card.querySelectorAll('.d-flex > div');
      const weatherDescEl = descElements[descElements.length - 2];
      if (weatherDescEl) weatherDescEl.textContent = data.day.condition.text;
      // Temps / humidity
      const tempEls = card.querySelectorAll('.d-flex .d-flex div:last-child');
      if (tempEls[0]) tempEls[0].innerHTML = `${Math.round(data.day.avgtemp_c)}&deg;C`;
      if (tempEls[1]) tempEls[1].innerHTML = `${data.day.avghumidity}%`;
    }
  });
}

// ============= LAST UPDATED: RELATIVE TIME ==============
function formatLastUpdatedTime(dateObj) {
  if (!(dateObj instanceof Date)) dateObj = new Date(dateObj);
  const now = new Date();
  const diff = Math.floor((now - dateObj) / (1000 * 60));
  if (diff < 1) return 'Just now';
  if (diff < 60) return `${diff} minute${diff === 1 ? '' : 's'} ago`;
  if (diff < 1440) return `${Math.floor(diff / 60)} hour${Math.floor(diff / 60) === 1 ? '' : 's'} ago`;
  // 1440min == 1 day
  return dateObj.toLocaleDateString('en-US', {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
  });
}
function updateLastUpdatedTime(lastUpdated) {
  const date = lastUpdated ? new Date(lastUpdated) : new Date();
  const formattedTime = formatLastUpdatedTime(date);

  // Update both mobile and desktop elements
  if (refs.lastUpdated) {
    refs.lastUpdated.textContent = formattedTime;
    refs.lastUpdated.dataset.lastUpdated = date.toISOString();
  }
  if (refs.desktopLastUpdated) {
    refs.desktopLastUpdated.textContent = formattedTime;
    refs.desktopLastUpdated.dataset.lastUpdated = date.toISOString();
  }
}
function startLastUpdatedInterval() {
  stopLastUpdatedInterval();
  lastUpdatedIntervalId = setInterval(() => {
    // Update mobile element
    if (refs.lastUpdated && refs.lastUpdated.dataset.lastUpdated) {
      refs.lastUpdated.textContent = formatLastUpdatedTime(new Date(refs.lastUpdated.dataset.lastUpdated));
    }
    // Update desktop element
    if (refs.desktopLastUpdated && refs.desktopLastUpdated.dataset.lastUpdated) {
      refs.desktopLastUpdated.textContent = formatLastUpdatedTime(new Date(refs.desktopLastUpdated.dataset.lastUpdated));
    }
  }, 60000);
}
function stopLastUpdatedInterval() {
  if (lastUpdatedIntervalId) clearInterval(lastUpdatedIntervalId);
}

// ========== SEARCH CITY FUNCTION ========== //
function searchCity(cityName) {
  if (cityName && cityName.trim()) {
    currentCity = cityName.trim();
    getWeatherData(currentCity);
  }
}

// ========== WEATHER ADVISORY ========== //
function updateWeatherAdvisory(currentWeather) {
  if (!refs.advisory || !currentWeather) return;
  let adv = '';
  if (currentWeather.precip_mm > 5) adv = '⚠️ Warning: Heavy rain expected. Carry an umbrella and be cautious of flooding.';
  else if (currentWeather.wind_kph > 30) adv = '💨 Warning: Strong winds expected. Secure loose objects outdoors.';
  else if (currentWeather.temp_c > 35) adv = '🌡️ Warning: Extreme heat. Stay hydrated and avoid prolonged sun exposure.';
  else if (currentWeather.temp_c < 5) adv = '❄️ Warning: Cold temperatures expected. Dress warmly and be cautious of icy conditions.';
  else if (currentWeather.uv && currentWeather.uv > 7) adv = '☀️ High UV levels detected. Use sunscreen and limit sun exposure.';
  else adv = '✅ No weather warnings for today. Enjoy your day!';
  refs.advisory.textContent = adv;
}

// ========== GENERIC CARD UPDATERS: DRY ========== //
function updateCardsWithData(cards, dataArr, propMap, fallbackText = "No data", emptyIndicesHide = true) {
  // propMap: { title: fn(data), value: fn(data), icon: fn(data) }
  for (let idx = 0; idx < cards.length; idx++) {
    const card = cards[idx];
    const data = dataArr && dataArr[idx];

    if (data && !data.error) {
      card.classList.remove('hidden');
      if (propMap.title) card.querySelector(propMap.title.selector).textContent = propMap.title.from(data);
      if (propMap.value) card.querySelector(propMap.value.selector).textContent = propMap.value.from(data);
      if (propMap.icon && card.querySelector(propMap.icon.selector)) {
        const el = card.querySelector(propMap.icon.selector);
        propMap.icon.action(el, data);
      }
    } else {
      // Only show info in the first card
      if (idx === 0) {
        card.classList.remove('hidden');
        if (propMap.title) card.querySelector(propMap.title.selector).textContent = fallbackText;
        if (propMap.value) card.querySelector(propMap.value.selector).textContent = "";
        if (propMap.icon && card.querySelector(propMap.icon.selector)) {
          propMap.icon.action(card.querySelector(propMap.icon.selector), {}); // fallback, if needed
        }
      }
      else if (emptyIndicesHide && card) card.classList.add("hidden");
    }
  }
}


// ========== MOST SEARCHED CITIES, POPULAR WEATHER: API ========== //
function updateMostSearchedCitiesDebounced() {
  if (mostSearchedDebounceTimeout) clearTimeout(mostSearchedDebounceTimeout);
  mostSearchedDebounceTimeout = setTimeout(updateMostSearchedCities, 500);
}
function updateMostSearchedCities() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  fetch('/api/search/most-searched', { signal: controller.signal })
    .then(response => response.ok ? response.json() : Promise.reject(response))
    .then(data => {
      log("most searched:", data);
      if (!Array.isArray(data) || !data.length) data = [];
      updateCardsWithData(
        refs.mostSearchedCards, data,
        {
          title: { selector: '.city-list-name', from: (d) => d.location || "No search history yet" },
          value: { selector: '.city-list-count', from: (d) => d.count ? d.count.toLocaleString() : "0" }
        },
        data.error ? "Error loading data" : "No search history yet"
      );
    })
    .catch(err => {
      log("Error fetching most searched:", err);
      updateCardsWithData(refs.mostSearchedCards, [],
        {
          title: { selector: '.city-list-name', from: () => "Error loading search history" },
          value: { selector: '.city-list-count', from: () => "-" }
        },
        "Request failed"
      );
    })
    .finally(() => clearTimeout(timeoutId));
}

function updatePopularCitiesWeatherDebounced() {
  if (popularWeatherDebounceTimeout) clearTimeout(popularWeatherDebounceTimeout);
  popularWeatherDebounceTimeout = setTimeout(updatePopularCitiesWeather, 500);
}
function updatePopularCitiesWeather() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  fetch('/api/search/popular-weather', { signal: controller.signal })
    .then(response => response.ok ? response.json() : Promise.reject(response))
    .then(data => {
      log("popular weather:", data);
      if (!Array.isArray(data) || !data.length) data = [];
      updateCardsWithData(
        refs.popularWeatherCards, data,
        {
          title: { selector: '.city-card-name', from: (d) => d.location?.name || d.location || "Unknown" },
          value: { selector: '.city-card-temp', from: (d) => d.current?.temp_c !== undefined ? `${Math.round(d.current.temp_c)}°` : (d.temperature !== undefined ? `${Math.round(d.temperature)}°` : "N/A") },
          icon: {
            selector: '.weather-icon',
            action: (el, d) => {
              if (!el) return;
              const iconUrl = d.current?.condition?.icon || d.icon;
              el.src = (iconUrl ? (iconUrl.startsWith('http') ? iconUrl : `https:${iconUrl}`) : '/static/images/Weather_Icon_Partly_sunny.png');
              el.alt = d.current?.condition?.text || d.condition || "Weather";
            }
          }
        },
        "Search for cities"
      );
    })
    .catch(err => {
      log("Popular weather error:", err);
      updateCardsWithData(refs.popularWeatherCards, [],
        {
          title: { selector: '.city-card-name', from: () => "Error loading popular cities" },
          value: { selector: '.city-card-temp', from: () => "Try again later" },
          icon: {
            selector: '.weather-icon',
            action: (el, d) => {
              if (!el) return;
              el.src = '/static/images/Weather_Icon_Partly_sunny.png';
              el.alt = "Error";
            }
          }
        },
        "Request failed"
      );
    })
    .finally(() => clearTimeout(timeoutId));
}


// ================== INPUT & EVENTS ==================== //
function setupEventListeners() {
  // City search
  if (refs.searchBtn && refs.cityInput) {
    refs.searchBtn.onclick = () => {
      const city = refs.cityInput.value.trim();
      if (city) {
        currentCity = city;
        getWeatherData(city);
        refs.cityInput.value = '';
      }
    };
  }

  // Main search button
  if (refs.mainSearchBtn && refs.cityInput) {
    refs.mainSearchBtn.onclick = () => {
      const city = refs.cityInput.value.trim();
      if (city) {
        currentCity = city;
        getWeatherData(city);
        refs.cityInput.value = '';
      }
    };
  }

  // Enter key for city input
  if (refs.cityInput) {
    refs.cityInput.onkeypress = (e) => {
      if (e.key === "Enter") {
        const city = refs.cityInput.value.trim();
        if (city) {
          currentCity = city;
          getWeatherData(city);
          refs.cityInput.value = '';
        }
      }
    };
  }
  // Location
  if (refs.locationBtn) {
    refs.locationBtn.onclick = () => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => getWeatherData(`${coords.latitude},${coords.longitude}`),
          (err) => showError("Unable to get your location. Please try searching for a city instead.")
        );
      } else {
        showError("Geolocation is not supported by your browser. Please try searching for a city.");
      }
    };
  }
  // Refresh
  if (refs.refreshBtn) {
    refs.refreshBtn.addEventListener('click', handleRefresh);
  }

  // Desktop City search
  if (refs.desktopSearchBtn && refs.desktopCityInput) {
    refs.desktopSearchBtn.onclick = () => {
      const city = refs.desktopCityInput.value.trim();
      if (city) {
        currentCity = city;
        getWeatherData(city);
        refs.desktopCityInput.value = '';
      }
    };
  }

  // Desktop Main search button
  if (refs.desktopMainSearchBtn && refs.desktopCityInput) {
    refs.desktopMainSearchBtn.onclick = () => {
      const city = refs.desktopCityInput.value.trim();
      if (city) {
        currentCity = city;
        getWeatherData(city);
        refs.desktopCityInput.value = '';
      }
    };
  }

  // Desktop Enter key for city input
  if (refs.desktopCityInput) {
    refs.desktopCityInput.onkeypress = (e) => {
      if (e.key === "Enter") {
        const city = refs.desktopCityInput.value.trim();
        if (city) {
          currentCity = city;
          getWeatherData(city);
          refs.desktopCityInput.value = '';
        }
      }
    };
  }

  // Desktop Location
  if (refs.desktopLocationBtn) {
    refs.desktopLocationBtn.onclick = () => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => getWeatherData(`${coords.latitude},${coords.longitude}`),
          (err) => showError("Unable to get your location. Please try searching for a city instead.")
        );
      } else {
        showError("Geolocation is not supported by your browser. Please try searching for a city.");
      }
    };
  }

  // Desktop Refresh
  if (refs.desktopRefreshBtn) {
    refs.desktopRefreshBtn.addEventListener('click', handleRefresh);
  }

  // City card click handlers using event delegation
  const mostSearchedContainer = document.querySelector('.city-list');
  if (mostSearchedContainer) {
    mostSearchedContainer.addEventListener('click', (e) => {
      const cityListItem = e.target.closest('.city-list-item');
      if (cityListItem) {
        const cityName = cityListItem.querySelector('.city-list-name')?.textContent;
        if (cityName && cityName !== "No search history yet") {
          currentCity = cityName;
          getWeatherData(cityName);
        }
      }
    });
  }

  const popularCitiesContainer = document.getElementById('popular-cities-container');
  if (popularCitiesContainer) {
    popularCitiesContainer.addEventListener('click', (e) => {
      const cityCard = e.target.closest('.weather-card');
      if (cityCard) {
        const cityName = cityCard.querySelector('.city-card-name')?.textContent;
        if (cityName && cityName !== "Unknown" && cityName !== "Error loading popular cities") {
          currentCity = cityName;
          getWeatherData(cityName);
        }
      }
    });
  }

  // Clean up intervals if page is unloaded
  window.addEventListener('beforeunload', stopLastUpdatedInterval);
}

function handleRefresh() {
  log("Refreshing:", currentCity);
  if (refs.refreshBtn) {
    const icon = refs.refreshBtn.querySelector('.material-symbols-outlined');
    if (icon) icon.classList.add("spinning");
    getWeatherData(currentCity);
    setTimeout(() => { if (icon) icon.classList.remove("spinning"); }, 1000);
  } else {
    getWeatherData(currentCity);
  }
}


// ================= WEATHER MAIN FETCH ==================
async function getWeatherData(city) {
  if (!city || city.trim() === '') {
    showError('Please enter a valid city name');
    return;
  }
  city = city.trim();
  
  showLoadingState(true);
  log(`Fetching weather for: ${city}`);
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`/api/weather/${city}`, { signal: controller.signal });
    if (!response.ok) {
      if (response.status === 404)
        throw new Error("City not found. Please check the spelling and try again.");
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    
    if (data.error) {
      throw new Error(data.error);
    }
    
    currentCity = city;
    updateUI(data);
    showLoadingState(false);

    // Update secondary data
    updateMostSearchedCitiesDebounced();
    updatePopularCitiesWeatherDebounced();

    // Update forecast if the function exists (defined in HTML template)
    if (window.fetchForecast) {
      window.fetchForecast(city);
    }
    
  } catch (error) {
    showLoadingState(false);
    const message = error.name === "AbortError" ? 
      "Request timed out. Please try again later." : 
      (error.message || "Failed to fetch weather data");
    showError(message);
  } finally {
    clearTimeout(timeoutId);
  }
}

// ================ SETUP INIT =================
function setup() {
  console.log('Setup function called...');
  
  cacheDom();
  setupEventListeners();
  
  console.log('About to call getWeatherData for:', currentCity);
  
  // Loading animation class
  const spinningCSS = `.spinning { animation: spin 1s linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }
  .hidden { display: none !important; }
  .loading-placeholder { color: #aaa !important; min-width: 3em; background: repeating-linear-gradient(90deg,#f5f5f5 0px,#ececec 10px,#f5f5f5 20px); border-radius: 4px; }
  .custom-error { position: fixed; top: 20px; right: 20px; z-index: 9999; max-width: 400px; }`;
  const styleElement = document.createElement('style'); styleElement.innerText = spinningCSS; document.head.append(styleElement);

  currentCity = "Manila";
  getWeatherData(currentCity);
  updateMostSearchedCities();
  updatePopularCitiesWeather();
  showLoadingState(false);
  startLastUpdatedInterval();
  
  console.log('Setup function completed.');
}

// Export functions for use in dashboard
window.getWeatherData = getWeatherData;
window.updateMostSearchedCities = updateMostSearchedCities;
window.updatePopularCitiesWeather = updatePopularCitiesWeather;

// INIT ON DOMContentLoaded
console.log('Adding DOMContentLoaded event listener...');
document.addEventListener('DOMContentLoaded', setup);

console.log('Script.js loaded completely!');

// ================ (end of file) =================
