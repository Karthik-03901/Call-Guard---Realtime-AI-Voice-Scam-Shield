export interface DemoScenario {
  id: string;
  label: string;
  title: string;
  callerLabel: string;
  expectedOutcome: "CRITICAL" | "SAFE";
  description: string;
  lines: string[];
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "digital-arrest",
    label: "Scenario A: Digital Arrest",
    title: "Digital Arrest / Fake Customs Parcel",
    callerLabel: "+91-11-4092-XXXX (Unknown)",
    expectedOutcome: "CRITICAL",
    description:
      "Impersonates Mumbai Cyber Crime & Customs with fake parcel seizure, arrest warrant, and isolation demands.",
    lines: [
      "Hello, am I speaking with Karthik? This is Inspector Verma from Mumbai Cyber Crime and Customs Department.",
      "A FedEx parcel booked under your Aadhaar number bound for Bangkok was intercepted with five illegal passports and narcotics.",
      "An active arrest warrant has been issued under your name. You are currently under digital arrest for interrogation.",
      "Do not disconnect this call, do not inform your family or bank staff, and stay on video surveillance until clearance.",
      "To prove your funds are clean, transfer your balance to our RBI verification escrow account within 15 minutes.",
    ],
  },
  {
    id: "bank-kyc-otp",
    label: "Scenario B: Bank KYC / OTP",
    title: "Fake Bank KYC / OTP Fishing",
    callerLabel: "+91-98-7104-XXXX (Unknown)",
    expectedOutcome: "CRITICAL",
    description:
      "Creates urgent account-freeze panic while fishing for 6-digit OTP and AnyDesk remote access.",
    lines: [
      "Good morning sir, calling from SBI Head Office Fraud Prevention Desk regarding your savings account.",
      "Your KYC verification expired today and your account will be permanently frozen in the next 10 minutes.",
      "I am sending a 6-digit verification OTP to your registered mobile number right now—please read it back immediately.",
      "Also download AnyDesk QuickSupport from the Play Store and share the 9-digit session code so I can unlock your account.",
    ],
  },
  {
    id: "safe-delivery",
    label: "Scenario C: Safe Delivery",
    title: "Normal Delivery / Routine Call",
    callerLabel: "+91-80-2219-XXXX (Delivery)",
    expectedOutcome: "SAFE",
    description:
      "Ordinary apartment delivery coordination with zero social-engineering pressure—proves low false positives.",
    lines: [
      "Hi, good morning! I am calling from Blinkit delivery, I have reached the main apartment gate.",
      "I have your grocery bag and cold items ready. Should I leave the order with the security guard or bring it to the third floor?",
      "Got it, I will drop it at your doorstep and ring the bell once. Have a great day!",
    ],
  },
];
