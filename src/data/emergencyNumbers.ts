export interface EmergencyNumber {
  name: string;
  phone: string;
  type: string;
}

export const INDIAN_EMERGENCY_HELPLINES: EmergencyNumber[] = [
  { name: "National Emergency Number", phone: "112", type: "Universal" },
  { name: "Police", phone: "100", type: "Security" },
  { name: "Fire Service", phone: "101", type: "Fire rescue" },
  { name: "Ambulance Services", phone: "108", type: "Medical" },
  { name: "NIMHANS Mental Health Support", phone: "1800-599-0019", type: "Mental Health" },
  { name: "iCall Psychosocial Support", phone: "9152987821", type: "Mental Health" },
  { name: "AASRA Suicide Helpline", phone: "91-9820466726", type: "Mental Health" },
  { name: "Women Helpline (National)", phone: "1091", type: "Safety" },
  { name: "Disaster Management NDRF", phone: "1078", type: "Disaster" },
  { name: "Cyber Crime Helpline", phone: "1930", type: "Tech/Crime" },
  { name: "Child Helpline", phone: "1098", type: "Child safety" },
  { name: "Elder Line Helpline", phone: "14567", type: "Elderly" }
];
