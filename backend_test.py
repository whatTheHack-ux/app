#!/usr/bin/env python3
"""
ESP32-S3 Live Stream Backend API Testing
Tests all backend endpoints for the ESP32-S3 streaming application
"""

import requests
import json
import sys
from datetime import datetime
import time

class ESP32StreamAPITester:
    def __init__(self, base_url="https://iot-video-feed.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log_result(self, test_name, success, response_data=None, error_msg=None):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {test_name} - PASSED")
            if response_data:
                print(f"   Response: {response_data}")
        else:
            self.failed_tests.append({
                "test": test_name,
                "error": error_msg,
                "response": response_data
            })
            print(f"❌ {test_name} - FAILED")
            if error_msg:
                print(f"   Error: {error_msg}")
            if response_data:
                print(f"   Response: {response_data}")

    def test_root_endpoint(self):
        """Test GET /api/ endpoint"""
        try:
            response = requests.get(f"{self.base_url}/api/", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                expected_message = "ESP32-S3 Live Stream Server"
                if data.get("message") == expected_message:
                    self.log_result("Root API Endpoint", True, data)
                else:
                    self.log_result("Root API Endpoint", False, data, "Unexpected message content")
            else:
                self.log_result("Root API Endpoint", False, None, f"Status code: {response.status_code}")
                
        except Exception as e:
            self.log_result("Root API Endpoint", False, None, str(e))

    def test_stream_stats(self):
        """Test GET /api/stream/stats endpoint"""
        try:
            response = requests.get(f"{self.base_url}/api/stream/stats", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                required_fields = ["fps", "frame_number", "is_receiving", "connected_clients"]
                
                if all(field in data for field in required_fields):
                    self.log_result("Stream Stats", True, data)
                else:
                    missing = [f for f in required_fields if f not in data]
                    self.log_result("Stream Stats", False, data, f"Missing fields: {missing}")
            else:
                self.log_result("Stream Stats", False, None, f"Status code: {response.status_code}")
                
        except Exception as e:
            self.log_result("Stream Stats", False, None, str(e))

    def test_stream_config(self):
        """Test GET /api/stream/config endpoint"""
        try:
            response = requests.get(f"{self.base_url}/api/stream/config", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                required_fields = ["esp32_ip", "udp_receive_port", "udp_command_port"]
                
                if all(field in data for field in required_fields):
                    # Validate expected values
                    expected_values = {
                        "udp_receive_port": 1234,
                        "udp_command_port": 1235
                    }
                    
                    valid_config = True
                    for key, expected in expected_values.items():
                        if data.get(key) != expected:
                            valid_config = False
                            break
                    
                    if valid_config:
                        self.log_result("Stream Config", True, data)
                    else:
                        self.log_result("Stream Config", False, data, "Config values don't match expected")
                else:
                    missing = [f for f in required_fields if f not in data]
                    self.log_result("Stream Config", False, data, f"Missing fields: {missing}")
            else:
                self.log_result("Stream Config", False, None, f"Status code: {response.status_code}")
                
        except Exception as e:
            self.log_result("Stream Config", False, None, str(e))

    def test_led_toggle(self):
        """Test POST /api/esp32/led endpoint"""
        try:
            response = requests.post(f"{self.base_url}/api/esp32/led", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                if "message" in data and "success" in data:
                    self.log_result("LED Toggle", True, data)
                else:
                    self.log_result("LED Toggle", False, data, "Missing required response fields")
            else:
                self.log_result("LED Toggle", False, None, f"Status code: {response.status_code}")
                
        except Exception as e:
            self.log_result("LED Toggle", False, None, str(e))

    def test_latest_frame(self):
        """Test GET /api/stream/frame endpoint"""
        try:
            response = requests.get(f"{self.base_url}/api/stream/frame", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                required_fields = ["frame", "frame_number", "fps"]
                
                if all(field in data for field in required_fields):
                    # Frame can be None if no stream is active
                    frame_status = "No frame (expected without ESP32)" if data["frame"] is None else "Frame data present"
                    result_data = {
                        "frame_status": frame_status,
                        "frame_number": data["frame_number"],
                        "fps": data["fps"]
                    }
                    self.log_result("Latest Frame", True, result_data)
                else:
                    missing = [f for f in required_fields if f not in data]
                    self.log_result("Latest Frame", False, data, f"Missing fields: {missing}")
            else:
                self.log_result("Latest Frame", False, None, f"Status code: {response.status_code}")
                
        except Exception as e:
            self.log_result("Latest Frame", False, None, str(e))

    def test_status_endpoints(self):
        """Test status check endpoints"""
        try:
            # Test POST /api/status
            test_data = {"client_name": f"test_client_{int(time.time())}"}
            response = requests.post(
                f"{self.base_url}/api/status", 
                json=test_data,
                headers={"Content-Type": "application/json"},
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                if "id" in data and "client_name" in data and "timestamp" in data:
                    self.log_result("Status Check POST", True, {"id": data["id"], "client_name": data["client_name"]})
                    
                    # Test GET /api/status
                    time.sleep(0.5)  # Brief delay
                    get_response = requests.get(f"{self.base_url}/api/status", timeout=10)
                    
                    if get_response.status_code == 200:
                        status_list = get_response.json()
                        if isinstance(status_list, list):
                            self.log_result("Status Check GET", True, f"Retrieved {len(status_list)} status entries")
                        else:
                            self.log_result("Status Check GET", False, status_list, "Response is not a list")
                    else:
                        self.log_result("Status Check GET", False, None, f"Status code: {get_response.status_code}")
                else:
                    missing = [f for f in ["id", "client_name", "timestamp"] if f not in data]
                    self.log_result("Status Check POST", False, data, f"Missing fields: {missing}")
            else:
                self.log_result("Status Check POST", False, None, f"Status code: {response.status_code}")
                
        except Exception as e:
            self.log_result("Status Check Endpoints", False, None, str(e))

    def run_all_tests(self):
        """Run all backend API tests"""
        print("🚀 Starting ESP32-S3 Stream Backend API Tests")
        print(f"📡 Testing against: {self.base_url}")
        print("=" * 60)
        
        # Test all endpoints
        self.test_root_endpoint()
        self.test_stream_stats()
        self.test_stream_config()
        self.test_led_toggle()
        self.test_latest_frame()
        self.test_status_endpoints()
        
        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for failure in self.failed_tests:
                print(f"  • {failure['test']}: {failure['error']}")
        
        success_rate = (self.tests_passed / self.tests_run) * 100 if self.tests_run > 0 else 0
        print(f"✨ Success Rate: {success_rate:.1f}%")
        
        return self.tests_passed == self.tests_run

def main():
    """Main test execution"""
    tester = ESP32StreamAPITester()
    success = tester.run_all_tests()
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())