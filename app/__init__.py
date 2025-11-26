from flask import Flask
import os
from dotenv import load_dotenv

# Load environment variables from .env file if it exists
load_dotenv()

def create_app():
    app = Flask(__name__)

    # Configuration from environment or sensible defaults
    app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'your-secret-key-here')
    app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///weather.db')
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    app.config['WEATHER_API_KEY'] = os.environ.get('WEATHER_API_KEY', 'a33ce6bea149466cbe981551253007')

    # Import db from models to avoid circular imports
    from app.models import db
    
    # Initialize database with app
    db.init_app(app)

    # Create tables if they don't exist
    with app.app_context():
        db.create_all()

    # Import and register blueprints
    from app.routes import main
    app.register_blueprint(main)

    return app
