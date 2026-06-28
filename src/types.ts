export interface Resource {
  name: string;
  contact: string;
  why: string;
}

export interface TriageResult {
  crisis_type: string;
  severity: "CRITICAL" | "URGENT" | "MODERATE";
  confidence: number;
  immediate_steps: string[];
  resources: Resource[];
  emergency_numbers: string[];
  time_estimate: string;
  follow_up_action: string;
}

export interface HistoryEntry {
  id: number;
  input: string;
  crisis_type: string;
  severity: "CRITICAL" | "URGENT" | "MODERATE";
  timestamp: string;
  resolved: boolean;
  result: TriageResult;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface NearbyService {
  place_id: string | number;
  display_name: string;
  name: string;
  lat: string;
  lon: string;
  distanceKm?: number;
  type?: string;
  address?: {
    road?: string;
    suburb?: string;
    city?: string;
    state?: string;
    postcode?: string;
  };
}
