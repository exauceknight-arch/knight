// Thermocycleur PCR - Arduino Uno + BTS7960 + Peltier TEC1-12706
// Bibliotheques : PID_v1 (Brett Beauregard), LiquidCrystal_I2C
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <PID_v1.h>

// --- Broches ---
const uint8_t PIN_RPWM = 5;   // chauffer
const uint8_t PIN_LPWM = 6;   // refroidir
const uint8_t PIN_EN   = 7;   // R_EN + L_EN
const uint8_t PIN_FAN  = 9;   // MOSFET ventilateur
const uint8_t PIN_NTC  = A0;
const uint8_t PIN_SW   = 4;   // bouton encodeur : demarrer / arreter

// --- Thermistance 100k (beta 3950), resistance fixe 100k en haut ---
const float R_FIXE = 100000.0, R0 = 100000.0, T0 = 298.15, BETA = 3950.0;

// --- Securite ---
const float T_MAX = 105.0;    // coupure d'urgence (C)
const float T_MIN = -5.0;     // capteur debranche / defaut

// --- Programme PCR : {temperature C, duree s} ---
struct Step { float temp; unsigned long secs; };
const Step INIT_STEP = {95, 180};
const Step CYCLE[] = { {95, 30}, {55, 30}, {72, 60} };   // adapter a tes amorces
const uint8_t N_CYCLE_STEPS = 3;
const uint8_t N_CYCLES = 30;
const Step FINAL_STEP = {72, 300};
const float HOLD_TEMP = 4;

LiquidCrystal_I2C lcd(0x27, 16, 2);   // essayer 0x3F si ecran vide

double setpoint = 25, input = 25, output = 0;
double Kp = 40, Ki = 0.8, Kd = 10;     // a regler selon ton montage
PID pid(&input, &output, &setpoint, Kp, Ki, Kd, DIRECT);

enum State { IDLE, INIT, CYCLING, FINAL, HOLD, ERROR } state = IDLE;
uint8_t cycleNo = 0, stepNo = 0;
unsigned long holdStart = 0; bool holding = false;
unsigned long lastLog = 0, lastLcd = 0;

float readTemp() {
  long sum = 0;
  for (uint8_t i = 0; i < 16; i++) sum += analogRead(PIN_NTC);
  float adc = sum / 16.0;
  if (adc < 5 || adc > 1018) return -99;            // capteur absent
  float r = R_FIXE * adc / (1023.0 - adc);
  float invT = 1.0 / T0 + log(r / R0) / BETA;
  return 1.0 / invT - 273.15;
}

void drive(double out) {
  if (out >= 0) { analogWrite(PIN_LPWM, 0); analogWrite(PIN_RPWM, (int)out); }
  else          { analogWrite(PIN_RPWM, 0); analogWrite(PIN_LPWM, (int)(-out)); }
}

void stopAll() {
  analogWrite(PIN_RPWM, 0); analogWrite(PIN_LPWM, 0);
  digitalWrite(PIN_EN, LOW);
}

void startStep(float t) { setpoint = t; holding = false; }

void begin_run() {
  digitalWrite(PIN_EN, HIGH);
  pid.SetMode(AUTOMATIC);
  state = INIT; cycleNo = 0; stepNo = 0;
  startStep(INIT_STEP.temp);
}

void advance() {
  switch (state) {
    case INIT:
      state = CYCLING; cycleNo = 1; stepNo = 0; startStep(CYCLE[0].temp); break;
    case CYCLING:
      stepNo++;
      if (stepNo >= N_CYCLE_STEPS) {
        stepNo = 0; cycleNo++;
        if (cycleNo > N_CYCLES) { state = FINAL; startStep(FINAL_STEP.temp); break; }
      }
      startStep(CYCLE[stepNo].temp); break;
    case FINAL: state = HOLD; startStep(HOLD_TEMP); break;
    default: break;
  }
}

unsigned long stepDuration() {
  if (state == INIT) return INIT_STEP.secs;
  if (state == CYCLING) return CYCLE[stepNo].secs;
  if (state == FINAL) return FINAL_STEP.secs;
  return 0;
}

void setup() {
  pinMode(PIN_RPWM, OUTPUT); pinMode(PIN_LPWM, OUTPUT);
  pinMode(PIN_EN, OUTPUT); pinMode(PIN_FAN, OUTPUT);
  pinMode(PIN_SW, INPUT_PULLUP);
  stopAll();
  Serial.begin(115200);
  lcd.init(); lcd.backlight();
  pid.SetOutputLimits(-200, 255);    // froid limite a ~80 % pour menager le Peltier
  pid.SetSampleTime(200);
  lcd.print("Thermocycleur"); lcd.setCursor(0, 1); lcd.print("Bouton = start");
}

void loop() {
  float t = readTemp();
  input = t;

  // Securite
  if (state != ERROR && (t > T_MAX || t < T_MIN)) {
    state = ERROR; stopAll(); pid.SetMode(MANUAL);
  }

  // Bouton
  static bool lastBtn = HIGH; static unsigned long lastPress = 0;
  bool btn = digitalRead(PIN_SW);
  if (lastBtn == HIGH && btn == LOW && millis() - lastPress > 300) {
    lastPress = millis();
    if (state == IDLE) begin_run();
    else if (state != ERROR) { state = IDLE; pid.SetMode(MANUAL); stopAll(); }
    else if (t > T_MIN && t < 50) state = IDLE;   // reset apres refroidissement
  }
  lastBtn = btn;

  // Ventilateur : toujours allume sauf en veille a froid
  analogWrite(PIN_FAN, (state == IDLE || state == ERROR) && t < 40 ? 0 : 255);

  if (state != IDLE && state != ERROR) {
    pid.Compute();
    drive(output);
    // Temps de maintien : demarre quand on est a +/-1 C de la consigne
    if (state != HOLD) {
      if (!holding && fabs(input - setpoint) < 1.0) { holding = true; holdStart = millis(); }
      if (holding && (millis() - holdStart) / 1000UL >= stepDuration()) advance();
    }
  }

  // Sortie serie : consigne,temperature,cycle,etat
  if (millis() - lastLog > 500) {
    lastLog = millis();
    Serial.print(setpoint); Serial.print(',');
    Serial.print(t); Serial.print(',');
    Serial.print(cycleNo); Serial.print(',');
    Serial.println((int)state);
  }

  // Ecran LCD
  if (millis() - lastLcd > 500) {
    lastLcd = millis();
    lcd.clear();
    if (state == ERROR) { lcd.print("ERREUR SECURITE"); lcd.setCursor(0,1); lcd.print("T="); lcd.print(t,1); }
    else if (state == IDLE) { lcd.print("Pret  T="); lcd.print(t,1); lcd.setCursor(0,1); lcd.print("Bouton = start"); }
    else {
      lcd.print("T:"); lcd.print(t,1); lcd.print(">"); lcd.print(setpoint,0);
      lcd.setCursor(0,1);
      if (state == CYCLING) { lcd.print("Cycle "); lcd.print(cycleNo); lcd.print('/'); lcd.print(N_CYCLES); }
      else if (state == INIT) lcd.print("Denaturation");
      else if (state == FINAL) lcd.print("Elongation fin.");
      else lcd.print("Maintien 4C");
    }
  }
}
