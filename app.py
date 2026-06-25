import os
import requests
from datetime import datetime, timezone
from flask import Flask, render_template, jsonify, request
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

API_KEY = os.getenv("API_KEY")
CURRENT_WEATHER_URL = "https://api.openweathermap.org/data/2.5/weather"
FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast"


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/weather")
def get_weather():
    city = request.args.get("city", "").strip()

    if not city:
        return jsonify({
            "success": False,
            "message": "Please enter a city name."
        }), 400

    if not API_KEY:
        return jsonify({
            "success": False,
            "message": "API key is missing. Check your .env file."
        }), 500

    try:
        current_response = requests.get(
            CURRENT_WEATHER_URL,
            params={
                "q": city,
                "appid": API_KEY,
                "units": "metric"
            },
            timeout=10
        )

        if current_response.status_code == 404:
            return jsonify({
                "success": False,
                "message": "City not found. Try a name like Bhopal,IN."
            }), 404

        if current_response.status_code != 200:
            return jsonify({
                "success": False,
                "message": "Unable to fetch weather data. Please try again later."
            }), current_response.status_code

        current_data = current_response.json()

        # Use coordinates from the matched city.
        # This prevents a second API request from selecting a different city
        # with the same name.
        latitude = current_data["coord"]["lat"]
        longitude = current_data["coord"]["lon"]

        forecast_response = requests.get(
            FORECAST_URL,
            params={
                "lat": latitude,
                "lon": longitude,
                "appid": API_KEY,
                "units": "metric"
            },
            timeout=10
        )

        if forecast_response.status_code != 200:
            return jsonify({
                "success": False,
                "message": "Current weather was found, but forecast data is unavailable."
            }), 500

        forecast_data = forecast_response.json()

        weather_result = {
            "success": True,
            "current": {
                "city": current_data["name"],
                "country": current_data["sys"]["country"],
                "latitude": latitude,
                "longitude": longitude,
                "timezone_offset": current_data["timezone"],
                "temperature": round(current_data["main"]["temp"]),
                "feels_like": round(current_data["main"]["feels_like"]),
                "humidity": current_data["main"]["humidity"],
                "wind_speed": round(current_data["wind"]["speed"] * 3.6, 1),
                "condition": current_data["weather"][0]["description"].title(),
                "icon": current_data["weather"][0]["icon"],
                "updated_at": current_data["dt"]
            },
            "forecast": create_five_day_forecast(
                forecast_data["list"],
                current_data["timezone"]
            )
        }

        return jsonify(weather_result)

    except requests.exceptions.Timeout:
        return jsonify({
            "success": False,
            "message": "The weather service took too long to respond."
        }), 504

    except requests.exceptions.RequestException:
        return jsonify({
            "success": False,
            "message": "Network error. Please check your internet connection."
        }), 500


def create_five_day_forecast(forecast_list, timezone_offset):
    daily_forecast = {}

    for item in forecast_list:
        # Convert the UTC API timestamp into the searched city's local date/time.
        local_time = datetime.fromtimestamp(
            item["dt"],
            tz=timezone.utc
        ).timestamp() + timezone_offset

        local_datetime = datetime.fromtimestamp(local_time, tz=timezone.utc)
        date = local_datetime.strftime("%Y-%m-%d")
        hour = local_datetime.hour
        temperature = item["main"]["temp"]

        if date not in daily_forecast:
            daily_forecast[date] = {
                "date": date,
                "min_temp": temperature,
                "max_temp": temperature,
                "condition": item["weather"][0]["description"].title(),
                "icon": item["weather"][0]["icon"],
                "closest_to_noon": 100
            }

        daily_forecast[date]["min_temp"] = min(
            daily_forecast[date]["min_temp"],
            temperature
        )
        daily_forecast[date]["max_temp"] = max(
            daily_forecast[date]["max_temp"],
            temperature
        )

        distance_from_noon = abs(hour - 12)

        if distance_from_noon < daily_forecast[date]["closest_to_noon"]:
            daily_forecast[date]["closest_to_noon"] = distance_from_noon
            daily_forecast[date]["condition"] = item["weather"][0]["description"].title()
            daily_forecast[date]["icon"] = item["weather"][0]["icon"]

    result = []

    for day in daily_forecast.values():
        result.append({
            "date": day["date"],
            "min_temp": round(day["min_temp"]),
            "max_temp": round(day["max_temp"]),
            "condition": day["condition"],
            "icon": day["icon"]
        })

    return result[:5]


if __name__ == "__main__":
    app.run(debug=True)