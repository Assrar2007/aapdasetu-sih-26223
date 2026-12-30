import { TELEMETRY_SCHEMA_VERSION } from './constants';

export interface PinRow {
  component: string;
  esp32Pin: string;
  signalType: string;
  voltageNote: string;
  status: 'Proposed' | 'Optional';
}

export interface BomItem {
  item: string;
  role: string;
  quantity: string;
  estimatedCost: string;
  sourceNote: string;
  buildStatus: 'Proposed (not yet assembled)';
}

export interface BuildStage {
  stage: string;
  title: string;
  goal: string;
  exitCriteria: string;
  status: 'Implemented (Software)' | 'Proposed (Next)';
}

export const HARDWARE_PIN_TABLE: PinRow[] = [
  {
    component: 'Ultrasonic water-level sensor (e.g., JSN-SR04T waterproof) TRIG',
    esp32Pin: 'GPIO 5',
    signalType: 'Digital Output (3.3V)',
    voltageNote: 'Check module supply; use resistor divider on ECHO if 5V.',
    status: 'Proposed',
  },
  {
    component: 'Ultrasonic water-level sensor ECHO',
    esp32Pin: 'GPIO 18',
    signalType: 'Digital Input (3.3V max)',
    voltageNote: 'CRITICAL: Use 1k/2k divider if sensor ECHO outputs 5V.',
    status: 'Proposed',
  },
  {
    component: 'Tipping-bucket rain gauge (reed switch) or resistive rain module',
    esp32Pin: 'GPIO 19',
    signalType: 'Interrupt Input (INPUT_PULLUP)',
    voltageNote: 'Debounce reed switch in firmware; verify pull-up behavior.',
    status: 'Proposed',
  },
  {
    component: 'Status LED (Green/Amber/Red or RGB)',
    esp32Pin: 'GPIO 25 / 26 / 27',
    signalType: 'Digital Output',
    voltageNote: 'Series current-limiting resistor (220–330 Ω) per LED.',
    status: 'Proposed',
  },
  {
    component: 'Active piezoelectric buzzer (local audible alert)',
    esp32Pin: 'GPIO 32',
    signalType: 'Digital / PWM via NPN transistor',
    voltageNote: 'Drive with transistor + flyback diode if drawing >15 mA.',
    status: 'Proposed',
  },
  {
    component: 'OLED display (0.96" I2C SSD1306) SDA / SCL',
    esp32Pin: 'GPIO 21 (SDA) / GPIO 22 (SCL)',
    signalType: 'I2C Bus (3.3V)',
    voltageNote: 'Optional local readout for operators during bench test.',
    status: 'Optional',
  },
  {
    component: 'Battery voltage sense divider',
    esp32Pin: 'GPIO 34 (ADC1_CH6)',
    signalType: 'Analog Input (0–3.3V)',
    voltageNote: 'Use ADC1 pin (safe alongside Wi-Fi). Calibrate ratio.',
    status: 'Optional',
  },
];

export const HARDWARE_BOM: BomItem[] = [
  {
    item: 'ESP32 DevKit (or equivalent 3.3V Wi-Fi/BLE MCU)',
    role: 'Local controller, sensor sampling, JSON telemetry over USB serial / future local link',
    quantity: '1',
    estimatedCost: 'Cost to be researched',
    sourceNote: 'Verify current local vendor pricing and genuine module spec.',
    buildStatus: 'Proposed (not yet assembled)',
  },
  {
    item: 'Waterproof ultrasonic distance sensor (JSN-SR04T class)',
    role: 'Non-contact distance-to-water-surface measurement above drainage channel',
    quantity: '1',
    estimatedCost: 'Cost to be researched',
    sourceNote: 'Prefer waterproof probe over exposed HC-SR04 for damp conditions.',
    buildStatus: 'Proposed (not yet assembled)',
  },
  {
    item: 'Tipping-bucket rain gauge (or bench test reed/module)',
    role: 'Pulse-based rainfall estimation (mm/hr derived over rolling window)',
    quantity: '1',
    estimatedCost: 'Cost to be researched',
    sourceNote: 'Requires known catchment area & volume-per-tip calibration.',
    buildStatus: 'Proposed (not yet assembled)',
  },
  {
    item: 'Status LEDs + resistors + active buzzer + transistor',
    role: 'Local visual/audible node health and threshold-crossed indicator',
    quantity: '1 kit',
    estimatedCost: 'Cost to be researched',
    sourceNote: 'Local electronics kit pricing varies by region.',
    buildStatus: 'Proposed (not yet assembled)',
  },
  {
    item: '0.96" I2C OLED display (SSD1306)',
    role: 'Optional local status screen (water cm, rain mm/hr, comm state)',
    quantity: '1 (optional)',
    estimatedCost: 'Cost to be researched',
    sourceNote: 'Optional for field node; helpful during bench debugging.',
    buildStatus: 'Proposed (not yet assembled)',
  },
  {
    item: 'Weather-resistant enclosure (IP65 class) + cable glands + mounting bracket',
    role: 'Protects controller & power bank from rain/splash/humidity',
    quantity: '1',
    estimatedCost: 'Cost to be researched',
    sourceNote: 'Add desiccant pack and downward-facing drip loop for cables.',
    buildStatus: 'Proposed (not yet assembled)',
  },
  {
    item: '5V regulated power supply / LiFePO4 battery + charging module',
    role: 'Continuous local power during short mains outage',
    quantity: '1',
    estimatedCost: 'Cost to be researched',
    sourceNote: 'Do not leave uncertified Li-ion cells unattended outdoors.',
    buildStatus: 'Proposed (not yet assembled)',
  },
];

export const BUILD_STAGES: BuildStage[] = [
  {
    stage: 'Stage 1',
    title: 'Deterministic Software Simulator',
    goal: 'Validate telemetry contract, stale/invalid sensor handling, review workflow, and exports.',
    exitCriteria: 'All scenarios and unit tests pass locally with zero cloud dependency.',
    status: 'Implemented (Software)',
  },
  {
    stage: 'Stage 2',
    title: 'Safe Indoor Bench Sensor Test',
    goal: 'Wire ESP32 + ultrasonic sensor + LEDs + buzzer on a breadboard over dry target/bucket.',
    exitCriteria: 'Serial JSON lines match aapdasetu.telemetry/v1 and pass parser validation.',
    status: 'Proposed (Next)',
  },
  {
    stage: 'Stage 3',
    title: 'Local Node Integration & Enclosure',
    goal: 'Add rain gauge pulse counter, optional OLED, power regulation, and sealed enclosure.',
    exitCriteria: '24-hour indoor stability log with sensor disconnect & power-loss recovery tests.',
    status: 'Proposed (Next)',
  },
  {
    stage: 'Stage 4',
    title: 'Supervised Field Observation (Non-Authoritative)',
    goal: 'Mount beside a supervised test drain with local permission and compare against ruler measurements.',
    exitCriteria: 'Documented drift, calibration notes, and authority feedback before any further phase.',
    status: 'Proposed (Next)',
  },
];

export const SAMPLE_PROTOCOL_PACKET = {
  schema: TELEMETRY_SCHEMA_VERSION,
  nodeId: 'ESP32-NODE-01',
  sequence: 42,
  timestamp: '2026-12-30T11:00:00.000Z',
  source: 'physical_device',
  waterLevelCm: 38.4,
  rainfallMmHr: 12.5,
  batteryMv: 3980,
  sensorFlags: {
    waterOk: true,
    rainOk: true,
    commOk: true,
  },
  note: 'Bench test reading — illustrative example only',
};

export const ESP32_BENCH_NOTES = [
  'Power via USB from a laptop first (5V regulated) — do NOT connect mains power directly.',
  'Always place a resistor divider on any 5V sensor ECHO pin before feeding an ESP32 3.3V GPIO.',
  'Test ultrasonic distance over a dry flat board or bucket indoors at 20 cm, 50 cm, and 100 cm.',
  'Simulate a water sensor dropout by disconnecting the TRIG/ECHO jumper and confirm waterOk reports false.',
  'Output one newline-delimited JSON object per reading matching aapdasetu.telemetry/v1 at 115200 baud.',
];
