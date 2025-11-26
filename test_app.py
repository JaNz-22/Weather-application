#!/usr/bin/env python3
"""
Simple test script to verify the Weather App functionality
"""
import requests
import json
import time

def test_weather_api():
    """Test the weather API endpoints"""
    base_url = "http://localhost:5000"
    
    print("🌤️  Testing Weather App...")
    print("=" * 50)
    
    # Test 1: Main page
    try:
        response = requests.get(f"{base_url}/", timeout=5)
        if response.status_code == 200:
            print("✅ Main page loads successfully")
        else:
            print(f"❌ Main page failed: {response.status_code}")
    except Exception as e:
        print(f"❌ Main page error: {e}")
    
    # Test 2: Weather API
    cities = ["Manila", "Tokyo", "London", "New York"]
    
    for city in cities:
        try:
            print(f"\n🔄 Testing weather for {city}...")
            response = requests.get(f"{base_url}/api/weather/{city}", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if 'location' in data and 'current' in data:
                    location = data['location']['name']
                    temp = data['current']['temp_c']
                    condition = data['current']['condition']['text']
                    print(f"✅ {location}: {temp}°C, {condition}")
                else:
                    print(f"❌ Invalid data structure for {city}")
            else:
                print(f"❌ API failed for {city}: {response.status_code}")
                
        except Exception as e:
            print(f"❌ Error testing {city}: {e}")
        
        # Small delay between requests
        time.sleep(1)
    
    # Test 3: Search history API
    try:
        print(f"\n🔄 Testing search history...")
        response = requests.get(f"{base_url}/api/search/most-searched", timeout=5)
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Search history: {data}")
        else:
            print(f"❌ Search history failed: {response.status_code}")
    except Exception as e:
        print(f"❌ Search history error: {e}")
    
    print("\n" + "=" * 50)
    print("🎉 Testing completed!")
    print("\nTo view the app, visit: http://localhost:5001")

if __name__ == "__main__":
    test_weather_api()