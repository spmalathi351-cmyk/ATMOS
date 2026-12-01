# ATMOS – Live Weather Intelligence Dashboard

**Understand the sky. Plan your day.**

## About the Project

ATMOS is a modern, responsive weather intelligence dashboard developed using HTML5, CSS3, and Vanilla JavaScript (ES6+).

It provides real-time weather information and a five-day weather forecast for cities worldwide using the free Open-Meteo Geocoding and Weather Forecast APIs.

The application requires no API key, backend server, or JavaScript framework.

**Assignment:** InternCircle – Full Stack Web Development – Project 04

## Features

- Real-time weather information for cities worldwide.
- Five-day weather forecast.
- Current temperature and feels-like temperature.
- Weather conditions with custom SVG icons.
- Humidity, wind speed, precipitation, and atmospheric pressure.
- Sunrise and sunset information.
- Celsius and Fahrenheit temperature conversion.
- Smart city search with input validation.
- Recent city searches using LocalStorage.
- Automatic restoration of the last searched city.
- Current location detection using the Geolocation API.
- Dynamic weather insights based on live readings.
- Loading, empty, error, and success states.
- Responsive design for desktop, tablet, and mobile devices.
- Premium dark glassmorphism interface.

## Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Styling and responsive design |
| JavaScript ES6+ | Application logic |
| Fetch API | HTTP requests |
| Async/Await | Asynchronous operations |
| Open-Meteo API | Weather data |
| LocalStorage | Saving user preferences |
| SVG | Weather icons and visual assets |

## API Integration

ATMOS uses two free Open-Meteo services.

**1. Geocoding API**

https://geocoding-api.open-meteo.com/v1/search

Converts city names into geographical coordinates and location details.

**2. Weather Forecast API**

https://api.open-meteo.com/v1/forecast

Retrieves current weather conditions and five-day forecast information.

No API key is required.

## Project Structure

```text
ATMOS/
│
├── index.html
├── style.css
├── script.js
├── README.md
│
└── assets/
    ├── icons/
    │   └── atmos-favicon.svg
    │
    └── images/
        └── atmospheric-backdrop.svg
```

## Installation and Setup

**Step 1: Clone the repository**

```bash
git clone YOUR_REPOSITORY_URL
```

**Step 2: Open the project folder**

```bash
cd ATMOS
```

**Step 3: Open in Visual Studio Code**

```bash
code .
```

**Step 4: Run the application**

Install the Live Server extension in VS Code, open `index.html`, and click **Go Live**.

Alternatively, use Python:

```bash
python -m http.server 5500
```

Open the following URL in your browser:

http://127.0.0.1:5500

## How It Works

1. The user enters a city name.
2. The Geocoding API finds the matching location.
3. The application retrieves latitude and longitude.
4. The Forecast API fetches current weather and five-day forecast data.
5. JavaScript processes the JSON response.
6. The dashboard dynamically displays weather information.
7. LocalStorage saves recent searches and user preferences.

## Error Handling

ATMOS includes handling for:

- Empty or invalid city input.
- City not found.
- Network connection failure.
- HTTP request errors.
- Invalid API responses.
- Geolocation permission denial.
- Location unavailable and timeout errors.

## LocalStorage

The application stores:

- `atmos_recent_cities` – Recent searches (maximum five cities).
- `atmos_last_city` – Last searched city.
- `atmos_unit` – Temperature preference (Celsius or Fahrenheit).

## Screenshots

Add actual screenshots of the completed application here:

- Desktop dashboard.
- Weather forecast view.
- Mobile responsive view.

## Future Enhancements

- 24-hour weather forecast.
- Air Quality Index (AQI).
- UV index monitoring.
- Multi-city weather comparison.
- Interactive weather charts.

## Deployment

ATMOS can be deployed using GitHub Pages.

1. Open the GitHub repository.
2. Navigate to **Settings → Pages**.
3. Select **Deploy from a branch**.
4. Choose the `main` branch.
5. Select `/ (root)`.
6. Click **Save**.
7. Wait for GitHub Pages to publish the website.

## Credits

- **Weather Data:** [Open-Meteo](https://open-meteo.com/)
- **Typography:** Google Fonts – Outfit and DM Sans
- **Development:** HTML5, CSS3, Vanilla JavaScript
- **Project Assignment:** InternCircle – Full Stack Web Development – Project 04

---

**ATMOS – Understand the sky. Plan your day.**
