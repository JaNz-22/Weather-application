from datetime import datetime
from flask_sqlalchemy import SQLAlchemy

# Initialize db here to avoid circular imports
db = SQLAlchemy()

class WeatherData(db.Model):
    """Model for storing weather data."""
    __tablename__ = 'weather_data'

    id = db.Column(db.Integer, primary_key=True)

    # Store location as string directly (simpler schema)
    location = db.Column(db.String(100), nullable=False, index=True)

    # Weather data fields
    temperature = db.Column(db.Float, nullable=False)
    humidity = db.Column(db.Float, nullable=False)
    wind_speed = db.Column(db.Float, nullable=False)
    precipitation = db.Column(db.Float, nullable=False)
    uv_index = db.Column(db.Float, nullable=False)

    # Add condition and icon fields to store weather description and icon URL
    condition_text = db.Column(db.String(100), nullable=True)
    condition_icon = db.Column(db.String(200), nullable=True)

    timestamp = db.Column(
        db.DateTime,
        nullable=False,
        default=datetime.utcnow,
        index=True
    )

    def to_dict(self):
        """Convert model to dictionary for JSON response."""
        return {
            'location': {'name': self.location},
            'current': {
                'temp_c': float(self.temperature),
                'humidity': float(self.humidity),
                'wind_kph': float(self.wind_speed),
                'precip_mm': float(self.precipitation),
                'uv': float(self.uv_index),
                'condition': {
                    'text': self.condition_text or 'Clear',
                    'icon': self.condition_icon or '//cdn.weatherapi.com/weather/64x64/day/116.png'
                }
            },
            'timestamp': self.timestamp.isoformat() if self.timestamp else None
        }

    def __repr__(self):
        return f'<WeatherData {self.location} - {self.temperature}°C>'


class SearchHistory(db.Model):
    """Model for tracking search history and counts."""
    __tablename__ = 'search_history'

    id = db.Column(db.Integer, primary_key=True)
    
    # Store location as string directly
    location = db.Column(db.String(100), nullable=False, unique=True, index=True)
    
    count = db.Column(db.Integer, default=1, nullable=False)
    last_searched = db.Column(
        db.DateTime,
        nullable=False,
        default=datetime.utcnow,
        index=True
    )

    def __repr__(self):
        return f'<SearchHistory {self.location} - {self.count} searches>'
