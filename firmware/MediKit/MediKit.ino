#include <ESP32Servo.h>
#include <Firebase_ESP_Client.h>
#include <WiFi.h>
#include <time.h>


// Provide the token generation process info.
#include "addons/TokenHelper.h"
// Provide the RTDB payload printing info and other helper functions.
#include "addons/RTDBHelper.h"

// 1. WiFi Credentials
#define WIFI_SSID "galaxy"
#define WIFI_PASSWORD "onetoeight1to8"

// 2. Firebase Credentials
#define API_KEY "AIzaSyDUgjgEaRErezcw8qknKcl9dpJaAf0gzx4"
#define DATABASE_URL "https://medikit-dispenser-default-rtdb.firebaseio.com/"

// 3. Servo Configuration
#define SERVO_PIN 13 // Change to your actual Servo pin
Servo myServo;

// NTP Server details
const char *ntpServer = "pool.ntp.org";
const long gmtOffset_sec =
    19800; // Offset for IST (+5:30) - change to your timezone
const int daylightOffset_sec = 0;

// Firebase objects
FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

// Schedule variables
#include <vector>
std::vector<String> compartmentTimings[5]; // index 1 to 4
String lastDispensedTime[5] = {"", "", "", "", ""};
String lastDispensedDate[5] = {"", "", "", "", ""};

void connectToWiFi() {
  Serial.print("Connecting to WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    Serial.print(".");
    delay(500);
  }
  Serial.println("\nConnected to WiFi!");
}

void setupNTP() {
  Serial.print("Synchronizing time via NTP");
  configTime(gmtOffset_sec, daylightOffset_sec, ntpServer);
  struct tm timeinfo;
  int retry = 0;
  while (!getLocalTime(&timeinfo) && retry < 15) {
    Serial.print(".");
    delay(1000);
    retry++;
  }
  if (retry == 15) {
    Serial.println("\nFailed to obtain time");
  } else {
    Serial.println("\nTime synchronized.");
  }
}

void setupFirebase() {
  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;

  // Since database rules are set to public read/write (test mode),
  // we do not need to sign up or sign in.
  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);
}

void dispenseCompartment(int compartmentNumber) {
  if (compartmentNumber < 1 || compartmentNumber > 4) {
    Serial.println("Invalid compartment number. Must be between 1 and 4.");
    return;
  }

  Serial.printf("Dispensing compartment %d...\n", compartmentNumber);

  // Compartment 0 is 0 deg. Compartment 1 is 45, 2 is 90, 3 is 135, 4 is 180.
  int targetAngle = compartmentNumber * 45;

  myServo.write(targetAngle);
  delay(3000); // Wait 3 seconds for pill to drop

  // Reset back to compartment 0
  myServo.write(0);
  Serial.println("Dispensing complete. Reset to 0.");
}

void getScheduleFromFirebase() {
  if (Firebase.ready()) {
    if (Firebase.RTDB.getJSON(&fbdo, "/schedule/compartments")) {
      FirebaseJson &json = fbdo.jsonObject();
      FirebaseJsonData jsonData;
      
      for (int i = 1; i <= 4; i++) {
        String path = "/" + String(i) + "/timings";
        json.get(jsonData, path);
        
        // Clear previous timings for this compartment
        compartmentTimings[i].clear();
        
        if (jsonData.success && jsonData.typeNum == FirebaseJson::JSON_ARRAY) {
          FirebaseJsonArray arr;
          jsonData.getArray(arr);
          
          for (size_t j = 0; j < arr.size(); j++) {
            FirebaseJsonData item;
            if (arr.get(item, j)) {
              if (item.typeNum == FirebaseJson::JSON_STRING) {
                compartmentTimings[i].push_back(item.stringValue);
              }
            }
          }
          
          // Print debug info
          Serial.printf("Compartment %d timings: ", i);
          for (size_t j = 0; j < compartmentTimings[i].size(); j++) {
            Serial.printf("%s ", compartmentTimings[i][j].c_str());
          }
          Serial.println();
        } else {
          Serial.printf("No timings found for compartment %d\n", i);
        }
      }
    } else {
      Serial.printf("Failed to get schedule JSON: %s\n", fbdo.errorReason().c_str());
    }
  }
}

void setup() {
  Serial.begin(115200);

  // Initialize Servo
  myServo.attach(SERVO_PIN);
  myServo.write(0); // Set to initial open position

  connectToWiFi();
  setupNTP();
  setupFirebase();
}

void loop() {
  // Fetch schedule every 10 seconds
  static unsigned long lastFetchTime = 0;
  if (millis() - lastFetchTime > 10000) {
    getScheduleFromFirebase();
    lastFetchTime = millis();
  }

  // Check current time against target times for all compartments
  struct tm timeinfo;
  if (getLocalTime(&timeinfo)) {
    char timeStringBuff[6]; // "HH:MM"
    strftime(timeStringBuff, sizeof(timeStringBuff), "%H:%M", &timeinfo);
    String currentTime = String(timeStringBuff);

    char dateStringBuff[11]; // "YYYY-MM-DD"
    strftime(dateStringBuff, sizeof(dateStringBuff), "%Y-%m-%d", &timeinfo);
    String currentDate = String(dateStringBuff);

    for (int i = 1; i <= 4; i++) {
      for (size_t j = 0; j < compartmentTimings[i].size(); j++) {
        String t = compartmentTimings[i][j];
        // If current time matches one of the timings
        if (currentTime == t) {
          // Check if we already dispensed this compartment at this specific time today
          if (!(lastDispensedDate[i] == currentDate && lastDispensedTime[i] == currentTime)) {
            dispenseCompartment(i);
            lastDispensedDate[i] = currentDate;
            lastDispensedTime[i] = currentTime;
          }
        }
      }
    }
  }

  delay(1000); // 1 second loop delay
}
