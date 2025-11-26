from app import create_app
import os

app = create_app()

if __name__ == '__main__':
    # WARNING: Do not use debug=True or Flask's built-in server in production!
    debug = os.getenv('FLASK_ENV', 'production') == 'development'
    # Pick up port from environment variable if set, else default to 5000
    port = int(os.getenv('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=debug)
