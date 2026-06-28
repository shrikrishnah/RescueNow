export interface PreClassifierResult {
  isCritical: boolean;
  instantEmergencyNumbers: string[];
  suggestedCrisisType: string | null;
}

export function runPreClassifier(input: string): PreClassifierResult {
  if (!input) {
    return { isCritical: false, instantEmergencyNumbers: [], suggestedCrisisType: null };
  }
  
  const normalized = input.toLowerCase();
  
  const criticalKeywords = [
    "death", "die", "unconscious", "not breathing", "no pulse", "unresponsive",
    "bleeding heavily", "severe bleeding", "heart attack", "collapsed", "collapse",
    "drowning", "choking", "stroke", "poisoning", "paralyzed", "cardiac arrest"
  ];

  const safetyKeywords = [
    "police", "cop", "violence", "accident", "robbery", "thief", "assault", "crash",
    "stolen", "threaten", "fight", "kidnap", "abuse", "attacked", "weapon", "gun", "knife"
  ];

  const fireKeywords = [
    "fire", "smoke", "explosion", "gas leak"
  ];

  const mentalKeywords = [
    "suicide", "suicidal", "self-harm", "hanging", "kill myself", "end my life",
    "slitting", "overdose", "harm myself", "want to die"
  ];

  let isCritical = false;
  let instantEmergencyNumbers: string[] = [];
  let suggestedCrisisType: string | null = null;

  // 1. Check suicide / mental health crisis
  if (mentalKeywords.some(keyword => normalized.includes(keyword))) {
    isCritical = true;
    instantEmergencyNumbers.push("iCall Psychological Help: 9152987821", "NIMHANS Mental Health: 1800-599-0019");
    suggestedCrisisType = "Immediate Psychological Crisis & Mental Health Support";
  }

  // 2. Check critical medical keywords
  else if (criticalKeywords.some(keyword => normalized.includes(keyword))) {
    isCritical = true;
    instantEmergencyNumbers.push("108 - Medical Ambulance", "112 - Universal Helpline");
    suggestedCrisisType = "Life-Threatening Emergency / Unconscious or Breathing Crisis";
  }

  // 3. Check fire hazard
  else if (fireKeywords.some(keyword => normalized.includes(keyword))) {
    isCritical = true;
    instantEmergencyNumbers.push("101 - Fire Department", "112 - Universal Helpline");
    suggestedCrisisType = "Active Fire or Hazard emergency";
  }

  // 4. Check safety / crime / accident
  else if (safetyKeywords.some(keyword => normalized.includes(keyword))) {
    isCritical = true; // force critical for safety risks
    instantEmergencyNumbers.push("100 - Police Control", "112 - Universal Emergency");
    suggestedCrisisType = "Threat to Personal Safety / Active Security Emergency";
  }

  // Deduplicate numbers
  instantEmergencyNumbers = Array.from(new Set(instantEmergencyNumbers));

  return {
    isCritical,
    instantEmergencyNumbers,
    suggestedCrisisType
  };
}
