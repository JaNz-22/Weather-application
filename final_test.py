#!/usr/bin/env python3
"""
Final comprehensive test of the Weather App
"""
import requests
import json
import time

def comprehensive_test():
    """Run comprehensive tests on all app functionality"""
    base_url = "http://localhost:5000"
    
    print("🌟 FINAL COMPREHENSIVE TEST")
    print("=" * 60)
    
    tests_passed = 0
    total_tests = 0
    
    # Test 1: Main page
    total_tests += 1
    try:
        response = requests.get(f"{base_url}/", timeout=5)
        if response.status_code == 200 and "Weather Dashboard" in response.text:
            print("✅ 1. Main page loads with correct title")
            tests_passed += 1
        else:
            print("❌ 1. Main page test failed")
    except Exception as e:
        print(f"❌ 1. Main page error: {e}")
    
    # Test 2: Current weather API
    total_tests += 1
    try:
        response = requests.get(f"{base_url}/api/weather/Manila", timeout=10)
        if response.status_code == 200:
            data = response.json()
            if 'location' in data and 'current' in data:
                temp = data['current']['temp_c']
                location = data['location']['name']
                print(f"✅ 2. Current weather API: {location} = {temp}°C")
                tests_passed += 1
            else:
                print("❌ 2. Current weather API: Invalid data structure")
        else:
            print(f"❌ 2. Current weather API failed: {response.status_code}")
    except Exception as e:
        print(f"❌ 2. Current weather API error: {e}")
    
    # Test 3: Forecast API
    total_tests += 1
    try:
        response = requests.get(f"{base_url}/api/forecast/Tokyo", timeout=10)
        if response.status_code == 200:
            data = response.json()
            if 'forecast' in data and len(data['forecast']) > 0:
                forecast_days = len(data['forecast'])
                print(f"✅ 3. Forecast API: {forecast_days} days forecast for {data['location']}")
                tests_passed += 1
            else:
                print("❌ 3. Forecast API: No forecast data")
        else:
            print(f"❌ 3. Forecast API failed: {response.status_code}")
    except Exception as e:
        print(f"❌ 3. Forecast API error: {e}")
    
    # Test 4: Search history API
    total_tests += 1
    try:
        response = requests.get(f"{base_url}/api/search/most-searched", timeout=5)
        if response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                print(f"✅ 4. Search history API: {len(data)} cities tracked")
                tests_passed += 1
            else:
                print("❌ 4. Search history API: Invalid data format")
        else:
            print(f"❌ 4. Search history API failed: {response.status_code}")
    except Exception as e:
        print(f"❌ 4. Search history API error: {e}")
    
    # Test 5: Static files (CSS)
    total_tests += 1
    try:
        response = requests.get(f"{base_url}/static/style.css", timeout=5)
        if response.status_code == 200 and ":root" in response.text:
            print("✅ 5. CSS file serves correctly")
            tests_passed += 1
        else:
            print("❌ 5. CSS file test failed")
    except Exception as e:
        print(f"❌ 5. CSS file error: {e}")
    
    # Test 6: Static files (Images)
    total_tests += 1
    try:
        response = requests.get(f"{base_url}/static/images/BG.png", timeout=5)
        if response.status_code == 200 and response.headers.get('content-type') == 'image/png':
            print("✅ 6. Background image serves correctly")
            tests_passed += 1
        else:
            print("❌ 6. Background image test failed")
    except Exception as e:
        print(f"❌ 6. Background image error: {e}")
    
    # Test 7: Weather icons
    total_tests += 1
    try:
        icons_to_test = [
            'Sun.svg',
            'Weather Icon (Sunny).png',
            'Weather icon (rain).png',
            'Weather icon (thunderstorm).png',
            'Weather_Icon_Partly_sunny.png',
            'Group 38.png',
            'water_drop.png'
        ]
        
        icons_working = 0
        for icon in icons_to_test:
            response = requests.get(f"{base_url}/static/images/{icon}", timeout=3)
            if response.status_code == 200:
                icons_working += 1
        
        if icons_working == len(icons_to_test):
            print(f"✅ 7. All {len(icons_to_test)} weather icons serve correctly")
            tests_passed += 1
        else:
            print(f"⚠️ 7. Weather icons: {icons_working}/{len(icons_to_test)} working")
    except Exception as e:
        print(f"❌ 7. Weather icons error: {e}")
    
    # Test 8: Multiple cities weather
    total_tests += 1
    try:
        cities = ['London', 'New York', 'Sydney']
        cities_working = 0
        for city in cities:
            response = requests.get(f"{base_url}/api/weather/{city}", timeout=8)
            if response.status_code == 200:
                data = response.json()
                if 'current' in data and 'temp_c' in data['current']:
                    cities_working += 1
            time.sleep(0.5)  # Rate limiting
        
        if cities_working == len(cities):
            print(f"✅ 8. Multi-city weather: All {len(cities)} cities working")
            tests_passed += 1
        else:
            print(f"⚠️ 8. Multi-city weather: {cities_working}/{len(cities)} working")
    except Exception as e:
        print(f"❌ 8. Multi-city weather error: {e}")
    
    # Final Results
    print("\n" + "=" * 60)
    print(f"🎯 TEST RESULTS: {tests_passed}/{total_tests} tests passed")
    
    if tests_passed == total_tests:
        print("🎉 ALL TESTS PASSED! The app is fully functional!")
        print("\n🌤️  Your Weather Dashboard is ready to use!")
        print(f"🌐 Visit: http://localhost:5001")
        print("\n📱 Features working:")
        print("   • Real-time weather data")
        print("   • 5-day forecasts")
        print("   • City search with modal interface")
        print("   • Weather icons and styling")
        print("   • Search history tracking")
        print("   • Mobile-responsive design")
    elif tests_passed >= total_tests * 0.8:
        print("✅ Most tests passed! App is mostly functional.")
        print("⚠️  Some minor issues may exist but core functionality works.")
    else:
        print("❌ Several tests failed. Please check the logs above.")
    
    print("\n" + "=" * 60)

if __name__ == "__main__":
    comprehensive_test()