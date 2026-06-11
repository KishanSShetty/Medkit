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
String targetTime = "";     // e.g., "13:00"
int targetCompartment = -1; // 1 to 4
bool doseDispensedToday = false;
String lastDispensedDate = "";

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
  configTime(gmtOffset_sec, daylightOffset_sec, ntpServer);
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo)) {
    Serial.println("Failed to obtain time");
    return;
  }
  Serial.println("Time synchronized.");
}

void setupFirebase() {
  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;

  // Sign in anonymously for simplicity, or use email/pass if configured
  if (Firebase.signUp(&config, &auth, "", "")) {
    Serial.println("Firebase Auth Successful");
  } else {
    Serial.printf("Firebase Auth Failed: %s\n",
                  config.signer.signupError.message.c_str());
  }

  config.token_status_callback = tokenStatusCallback;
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
    // We assume dashboard writes to /schedule/time and /schedule/compartment
    if (Firebase.RTDB.getString(&fbdo, "/schedule/time")) {
      targetTime = fbdo.stringData();
      Serial.printf("Target Time: %s\n", targetTime.c_str());
    }
    if (Firebase.RTDB.getInt(&fbdo, "/schedule/compartment")) {
      targetCompartment = fbdo.intData();
      Serial.printf("Target Compartment: %d\n", targetCompartment);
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

  // Check current time against target time
  struct tm timeinfo;
  if (getLocalTime(&timeinfo)) {
    char timeStringBuff[6]; // "HH:MM"
    strftime(timeStringBuff, sizeof(timeStringBuff), "%H:%M", &timeinfo);
    String currentTime = String(timeStringBuff);

    char dateStringBuff[11]; // "YYYY-MM-DD"
    strftime(dateStringBuff, sizeof(dateStringBuff), "%Y-%m-%d", &timeinfo);
    String currentDate = String(dateStringBuff);

    // Reset the daily dispense flag if it's a new day
    if (currentDate != lastDispensedDate) {
      doseDispensedToday = false;
    }

    if (currentTime == targetTime && !doseDispensedToday &&
        targetCompartment >= 1 && targetCompartment <= 4) {
      dispenseCompartment(targetCompartment);
      doseDispensedToday = true;
      lastDispensedDate = currentDate;
    }
  }

  delay(1000); // 1 second loop delay
}
