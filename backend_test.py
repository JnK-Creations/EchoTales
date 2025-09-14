import requests
import sys
import json
from datetime import datetime
import time

class EchoTalesAPITester:
    def __init__(self, base_url="https://tts-demo.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.user_id = None
        self.current_tts_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, dict) and len(str(response_data)) < 500:
                        print(f"   Response: {response_data}")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        return self.run_test("Root Endpoint", "GET", "", 200)

    def test_register(self, email, username, password):
        """Test user registration"""
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data={"email": email, "username": username, "password": password}
        )
        if success and 'id' in response:
            self.user_id = response['id']
            return True
        return False

    def test_login(self, email, password):
        """Test user login and get token"""
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data={"email": email, "password": password}
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            print(f"   Token obtained: {self.token[:20]}...")
            return True
        return False

    def test_get_current_user(self):
        """Test getting current user info"""
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        return success and 'id' in response

    def test_get_voices(self):
        """Test getting available voices"""
        success, response = self.run_test(
            "Get Voices",
            "GET",
            "voices",
            200
        )
        if success and isinstance(response, list) and len(response) > 0:
            print(f"   Found {len(response)} voices")
            # Print first few voices
            for i, voice in enumerate(response[:3]):
                print(f"   Voice {i+1}: {voice.get('name')} - {voice.get('description')}")
            return True
        return False

    def test_generate_tts(self, text="Hello, this is a test of EchoTales TTS system!", voice_id="21m00Tcm4TlvDq8ikWAM"):
        """Test TTS generation"""
        success, response = self.run_test(
            "Generate TTS",
            "POST",
            "tts",
            200,
            data={
                "text": text,
                "voice_id": voice_id,
                "stability": 0.5,
                "similarity_boost": 0.5,
                "style": 0.0,
                "use_speaker_boost": True
            }
        )
        if success and 'id' in response and 'audio_url' in response:
            self.current_tts_id = response['id']
            print(f"   TTS ID: {self.current_tts_id}")
            print(f"   Audio URL length: {len(response['audio_url'])}")
            return True
        return False

    def test_save_tts(self, title="Test Saved TTS"):
        """Test saving generated TTS"""
        if not self.current_tts_id:
            print("❌ No TTS ID available for saving")
            return False
            
        success, response = self.run_test(
            "Save TTS",
            "POST",
            "tts/save",
            200,
            data={
                "title": title,
                "tts_id": self.current_tts_id
            }
        )
        return success and 'id' in response

    def test_get_saved_tts(self):
        """Test getting saved TTS list"""
        success, response = self.run_test(
            "Get Saved TTS",
            "GET",
            "tts/saved",
            200
        )
        if success and isinstance(response, list):
            print(f"   Found {len(response)} saved TTS")
            return True, response
        return False, []

    def test_delete_saved_tts(self, tts_id):
        """Test deleting saved TTS"""
        success, response = self.run_test(
            "Delete Saved TTS",
            "DELETE",
            f"tts/saved/{tts_id}",
            200
        )
        return success

def main():
    print("🎤 Starting EchoTales API Testing...")
    print("=" * 50)
    
    # Setup
    tester = EchoTalesAPITester()
    timestamp = datetime.now().strftime('%H%M%S')
    test_email = f"test_user_{timestamp}@echrotales.com"
    test_username = f"testuser_{timestamp}"
    test_password = "TestPass123!"

    print(f"Test user: {test_email}")
    print(f"Username: {test_username}")

    # Test sequence
    try:
        # 1. Test root endpoint
        if not tester.test_root_endpoint():
            print("❌ Root endpoint failed, stopping tests")
            return 1

        # 2. Test user registration
        if not tester.test_register(test_email, test_username, test_password):
            print("❌ Registration failed, stopping tests")
            return 1

        # 3. Test user login
        if not tester.test_login(test_email, test_password):
            print("❌ Login failed, stopping tests")
            return 1

        # 4. Test getting current user
        if not tester.test_get_current_user():
            print("❌ Get current user failed")

        # 5. Test getting voices
        if not tester.test_get_voices():
            print("❌ Get voices failed")

        # 6. Test TTS generation
        if not tester.test_generate_tts():
            print("❌ TTS generation failed")
        else:
            # 7. Test saving TTS (only if generation succeeded)
            if not tester.test_save_tts():
                print("❌ Save TTS failed")

        # 8. Test getting saved TTS
        success, saved_list = tester.test_get_saved_tts()
        if not success:
            print("❌ Get saved TTS failed")
        elif len(saved_list) > 0:
            # 9. Test deleting saved TTS (if any exist)
            first_saved_id = saved_list[0]['id']
            if not tester.test_delete_saved_tts(first_saved_id):
                print("❌ Delete saved TTS failed")

    except Exception as e:
        print(f"❌ Unexpected error during testing: {str(e)}")
        return 1

    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())