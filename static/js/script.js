const searchBtn = document.getElementById("searchBtn");
const cityInput = document.getElementById("cityInput");
const weatherResult = document.getElementById("weatherResult");

let cityClockInterval;

searchBtn.addEventListener("click", searchWeather);

cityInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        searchWeather();
    }
});

async function searchWeather() {
    const city = cityInput.value.trim();

    if (!city) {
        showMessage("Please enter a city name.", "error");
        return;
    }

    showLoading();

    try {
        const response = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
        const data = await response.json();

        if (!response.ok || !data.success) {
            showMessage(data.message || "Something went wrong.", "error");
            return;
        }

        displayWeather(data);

    } catch (error) {
        showMessage("Unable to connect to the server. Please try again.", "error");
    }
}

function showLoading() {
    weatherResult.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>Loading weather data...</p>
        </div>
    `;
}

function showMessage(message, type) {
    clearInterval(cityClockInterval);

    weatherResult.innerHTML = `
        <div class="message ${type}">
            ${message}
        </div>
    `;
}

function getCityLocalTime(timezoneOffset) {
    const utcMilliseconds = Date.now() + (new Date().getTimezoneOffset() * 60 * 1000);
    const cityMilliseconds = utcMilliseconds + (timezoneOffset * 1000);

    return new Date(cityMilliseconds).toLocaleString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
    });
}

function startCityClock(timezoneOffset) {
    clearInterval(cityClockInterval);

    const updateClock = () => {
        const cityTimeElement = document.getElementById("cityTime");

        if (cityTimeElement) {
            cityTimeElement.textContent = getCityLocalTime(timezoneOffset);
        }
    };

    updateClock();
    cityClockInterval = setInterval(updateClock, 1000);
}

function formatCityTimestamp(unixTimestamp, timezoneOffset) {
    const utcMilliseconds = unixTimestamp * 1000;
    const cityMilliseconds = utcMilliseconds + (timezoneOffset * 1000);

    return new Date(cityMilliseconds).toLocaleString("en-IN", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
    });
}

function displayWeather(data) {
    const current = data.current;
    const updatedTime = new Date(current.updated_at * 1000).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
    });

    const forecastCards = data.forecast.map((day) => {
        const formattedDate = new Date(`${day.date}T00:00:00`).toLocaleDateString(
            "en-IN", {
                weekday: "short",
                day: "numeric",
                month: "short"
            }
        );

        return `
            <div class="forecast-card">
                <p class="forecast-date">${formattedDate}</p>

                <img
                    src="https://openweathermap.org/img/wn/${day.icon}@2x.png"
                    alt="${day.condition}">

                <p class="forecast-temp">
                    ${day.min_temp}°C / ${day.max_temp}°C
                </p>

                <p class="forecast-condition">${day.condition}</p>
            </div>
        `;
    }).join("");

    weatherResult.innerHTML = `
        <section class="weather-card">
            <div class="location">
                <span>📍</span>
                <h2>${current.city}, ${current.country}</h2>
            </div>

            <p class="city-time">
                Current local time: <span id="cityTime"></span>
            </p>

            <p class="updated-time">
                Weather data updated: ${updatedTime}
            </p>

            <p class="coordinates">
                Coordinates: ${current.latitude}, ${current.longitude}
            </p>

            <div class="main-weather">
                <img
                    class="weather-icon"
                    src="https://openweathermap.org/img/wn/${current.icon}@4x.png"
                    alt="${current.condition}">

                <div>
                    <p class="temperature">${current.temperature}°C</p>
                    <p class="condition">${current.condition}</p>
                </div>
            </div>

            <div class="weather-details">
                <div class="detail-item">
                    <span>🤔 Feels Like</span>
                    <strong>${current.feels_like}°C</strong>
                </div>

                <div class="detail-item">
                    <span>💧 Humidity</span>
                    <strong>${current.humidity}%</strong>
                </div>

                <div class="detail-item">
                    <span>💨 Wind Speed</span>
                    <strong>${current.wind_speed} kh/h</strong>
                </div>
            </div>
        </section>

        <section class="forecast-section">
            <h2>5-Day Forecast</h2>
            <div class="forecast-grid">
                ${forecastCards}
            </div>
        </section>
    `;

    startCityClock(current.timezone_offset);
}