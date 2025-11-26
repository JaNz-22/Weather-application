import logging
from flask import Blueprint, render_template, jsonify, request, current_app
from app.models import db, WeatherData, SearchHistory
from sqlalchemy.exc import IntegrityError
from sqlalchemy import func
from datetime import datetime, timedelta
import requests
import os

main = Blueprint('main', __name__)

# --- CONFIGURATION ---
# This section sets up all the configuration variables we need for the weather app

# How long to cache weather data in minutes - so we don't make too many API calls
CACHE_MINUTES = int(os.environ.get('WEATHER_CACHE_MINUTES', 10))

# How long to wait for the weather API to respond before giving up
WEATHER_API_TIMEOUT = int(os.environ.get('WEATHER_API_TIMEOUT', 5))

# The API key for weatherapi.com - this is required to get weather data
WEATHER_API_KEY = os.environ.get('WEATHER_API_KEY', 'a33ce6bea149466cbe981551253007')

# Check if we have the API key, if not we can't work
if not WEATHER_API_KEY:
    raise RuntimeError("WEATHER_API_KEY environment variable not set")
    
# --- LOGGER SETUP ---
# Set up logging so we can track what the app is doing
logger = logging.getLogger("weather_app")  # App-wide logger; configure as appropriate, e.g. in app.py

# --- UTILITY FUNCTIONS ---
# These are helper functions that do common tasks

def get_cached_weather_data_for_city(city_name, cache_time_in_minutes=CACHE_MINUTES):
    """This function checks if we have recent weather data for a city in our database.
    It returns the most recent weather entry for the city within the cache time window, or None if no recent data exists."""
    # Calculate the cutoff time - anything older than this is too old to use
    time_cutoff = datetime.utcnow() - timedelta(minutes=cache_time_in_minutes)

    # Query the database for weather data for this city that is newer than the cutoff
    weather_record = (WeatherData.query
                .filter(WeatherData.location == city_name)
                .filter(WeatherData.timestamp > time_cutoff)
                .order_by(WeatherData.timestamp.desc())
                .first())

    # Return the record we found (or None if no recent data)
    return weather_record

def fetch_weather_data_from_external_api(city_name, number_of_days=1, request_timeout=WEATHER_API_TIMEOUT):
    """This function gets weather data from the external weather API (weatherapi.com).
    It takes a city name and returns weather information including forecast if requested."""
    # Build the URL for the API request
    api_url = f"https://api.weatherapi.com/v1/forecast.json?key={WEATHER_API_KEY}&q={city_name}&days={number_of_days}"

    # Make the HTTP request to get the weather data
    api_response = requests.get(api_url, timeout=request_timeout)

    # Check if the request was successful, raise an error if not
    api_response.raise_for_status()

    # Parse the JSON response and return it
    weather_data_json = api_response.json()
    return weather_data_json

def save_weather_data_to_database(weather_api_response_data):
    """This function takes weather data from the API and saves it to our database.
    It creates a new WeatherData record with all the weather information."""
    # Create a new WeatherData object with all the weather information
    new_weather_record = WeatherData(
        location        = weather_api_response_data['location']['name'],
        temperature     = weather_api_response_data['current']['temp_c'],
        humidity        = weather_api_response_data['current']['humidity'],
        wind_speed      = weather_api_response_data['current']['wind_kph'],
        precipitation   = weather_api_response_data['current']['precip_mm'],
        uv_index        = weather_api_response_data['current']['uv'],
        condition_text  = weather_api_response_data['current']['condition']['text'],
        condition_icon  = weather_api_response_data['current']['condition']['icon'],
        timestamp       = datetime.utcnow()
    )

    # Add the new record to the database session
    db.session.add(new_weather_record)

    # Return the record we just created
    return new_weather_record

def update_or_create_search_history_entry(location_name):
    """This function keeps track of how many times each city has been searched.
    It either updates an existing search history record or creates a new one."""
    # Try to find an existing search history record for this location
    existing_search_record = SearchHistory.query.filter_by(location=location_name).first()

    if existing_search_record:
        # If we found an existing record, increase the search count by 1
        existing_search_record.count += 1
        # Update the last searched timestamp to now
        existing_search_record.last_searched = datetime.utcnow()
    else:
        # If no existing record, create a new one with count = 1
        existing_search_record = SearchHistory(location=location_name, count=1, last_searched=datetime.utcnow())
        # Add the new record to the database session
        db.session.add(existing_search_record)

    # Note: caller should commit the transaction

# --- ENDPOINTS ---

@main.route('/api/weather/<city>')
def get_weather_api(city):
    """API endpoint to get weather data for a city, using cache, and track searches."""
    city = city.strip()

    try:
        # 1. Check cache/database for recent data
        cached_weather_data = get_cached_weather_data_for_city(city)
        if cached_weather_data:
            # Return cached data as JSON
            # Track search history as well
            try:
                update_or_create_search_history_entry(cached_weather_data.location)
                db.session.commit()
            except Exception as db_error:
                logger.warning(f"Error updating search history for cached weather ({city}): {db_error}")
                db.session.rollback()
            return jsonify(cached_weather_data.to_dict())
        
        # 2. Fetch from external API
        weather_data = fetch_weather_data_from_external_api(city, number_of_days=5)
        
        # 3. Store in DB
        try:
            save_weather_data_to_database(weather_data)
            update_or_create_search_history_entry(weather_data['location']['name'])
            db.session.commit()
        except IntegrityError as ie:
            logger.warning(f"IntegrityError saving weather/search for {city}: {ie}")
            db.session.rollback()
        except Exception as db_error:
            logger.error(f"Database error for {city}: {db_error}")
            db.session.rollback()
        
        return jsonify(weather_data)
    
    except requests.RequestException as e:
        logger.error(f"Request error fetching weather for {city}: {e}")
        return jsonify({'error': f'Failed to fetch weather data: {str(e)}'}), 502
    except Exception as e:
        logger.error(f"Unexpected error in /api/weather/{city}: {e}")
        return jsonify({'error': f'Internal server error: {str(e)}'}), 500

@main.route('/api/forecast/<city>')
def get_forecast_api(city):
    """API endpoint to get 5-day forecast data for a city."""
    city = city.strip()
    
    try:
        # Fetch 5-day forecast from external API
        weather_data = fetch_weather_data_from_external_api(city, number_of_days=5)
        
        # Extract forecast data
        forecast_data = []
        if 'forecast' in weather_data and 'forecastday' in weather_data['forecast']:
            for day_data in weather_data['forecast']['forecastday']:
                forecast_data.append({
                    'date': day_data['date'],
                    'max_temp': day_data['day']['maxtemp_c'],
                    'min_temp': day_data['day']['mintemp_c'],
                    'condition': day_data['day']['condition']['text'],
                    'icon': day_data['day']['condition']['icon'],
                    'humidity': day_data['day']['avghumidity']
                })
        
        return jsonify({
            'location': weather_data['location']['name'],
            'forecast': forecast_data
        })
        
    except requests.RequestException as e:
        logger.error(f"Request error fetching forecast for {city}: {e}")
        return jsonify({'error': f'Failed to fetch forecast data: {str(e)}'}), 502
    except Exception as e:
        logger.error(f"Unexpected error in /api/forecast/{city}: {e}")
        return jsonify({'error': f'Internal server error: {str(e)}'}), 500

@main.route('/api/search/most-searched')
def get_most_searched():
    """Get the most searched cities."""
    try:
        # Index on 'count' assumed for large tables
        top_searches = SearchHistory.query.order_by(SearchHistory.count.desc()).limit(5).all()
        return jsonify([
            {'location': s.location, 'count': s.count}
            for s in top_searches
        ])
    except Exception as e:
        logger.error(f"Failed to fetch search history: {e}")
        return jsonify({'error': f'Failed to fetch search history: {str(e)}'}), 500

@main.route('/api/search/popular-weather')
def get_popular_weather():
    """Get weather for popular cities (reuse DB cache for efficiency)."""
    try:
        top_cities = SearchHistory.query.order_by(SearchHistory.count.desc()).limit(2).all()
        if not top_cities:
            return jsonify([])
        result = []
        for city in top_cities:
            city_name = city.location
            # Try DB cache first (current weather: within cache window)
            cached_weather_record = get_cached_weather_data_for_city(city_name)
            if cached_weather_record:
                # Use cached data in the same format as main weather API
                result.append(cached_weather_record.to_dict())
                continue
            # If not in cache, fetch
            try:
                url = f"https://api.weatherapi.com/v1/current.json?key={WEATHER_API_KEY}&q={city_name}"
                response = requests.get(url, timeout=WEATHER_API_TIMEOUT)
                response.raise_for_status()
                weather = response.json()
                # Store in cache for subsequent calls
                try:
                    rec = WeatherData(
                        location    = weather['location']['name'],
                        temperature = weather['current']['temp_c'],
                        humidity    = weather['current']['humidity'],
                        wind_speed  = weather['current']['wind_kph'],
                        precipitation = weather['current']['precip_mm'],
                        uv_index    = weather['current']['uv'],
                        condition_text = weather['current']['condition']['text'],
                        condition_icon = weather['current']['condition']['icon'],
                        timestamp   = datetime.utcnow()
                    )
                    db.session.add(rec)
                    db.session.commit()
                except Exception as db_err:
                    logger.warning(f"Error caching weather for {city_name}: {db_err}")
                    db.session.rollback()
                result.append(weather)
            except Exception as api_err:
                logger.warning(f"Failed to fetch popular city weather for {city_name}: {api_err}")
                continue
        return jsonify(result)

    except Exception as e:
        logger.error(f"Failed to fetch popular weather: {e}")
        return jsonify({'error': f'Failed to fetch popular weather: {str(e)}'}), 500

@main.route('/')
def index():
    """Render the main dashboard page."""
    return render_template('dashboard.html')


# --- Model additions for completeness, in case you need to add to_dict() ---

# Sample to_dict for WeatherData (add to your WeatherData class in app/models.py):
"""
def to_dict(self):
    return {
        'location': self.location,
        'temperature': self.temperature,
        'humidity': self.humidity,
        'wind_speed': self.wind_speed,
        'precipitation': self.precipitation,
        'uv_index': self.uv_index,
        'timestamp': self.timestamp.isoformat() if self.timestamp else None
        # Add 'condition', 'icon' etc as needed if you extend WeatherData model
    }
"""
