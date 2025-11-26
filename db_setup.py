from app import create_app
from app.models import db
import os

app = create_app()

def create_tables_for_dev():
    """Create tables for dev/testing ONLY. Not for production!"""
    with app.app_context():
        db.create_all()
        print("Database tables created successfully (development mode).")

if __name__ == '__main__':
    # If you want to auto-create tables ONLY in development, uncomment below:
    # if app.config.get('ENV') == 'development':
    #     create_tables_for_dev()
    
    # Or, safer: use an env variable trigger for LOCAL dev bootstrap
    # if os.environ.get('FLASK_CREATE_ALL') == '1':
    #     create_tables_for_dev()
    
    app.run()
