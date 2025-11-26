#!/bin/bash

# Weather App Startup Script
echo "🌤️  Starting Weather Dashboard..."

# Check if virtual environment exists
if [ ! -d "new_venv" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv new_venv
fi

# Activate virtual environment
echo "🔧 Activating virtual environment..."
source new_venv/bin/activate

# Install dependencies
echo "📥 Installing dependencies..."
pip install -r requirements.txt

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "📄 Creating .env file from template..."
    cp .env.example .env
    echo "⚠️  Please edit .env file with your API key from https://www.weatherapi.com/"
fi

# Load environment variables from .env if python-dotenv is installed
if pip list | grep -q python-dotenv; then
    echo "🔑 Loading environment variables from .env file..."
    export $(grep -v '^#' .env | xargs)
fi

# Start the application
echo "🚀 Starting the weather dashboard..."
echo "📍 Server will be available at: http://localhost:5000"
echo ""

python3 weatherapp.py