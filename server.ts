import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dns from "dns";

// Fix Node v17+ localhost DNS resolution order if method exists
if (dns && typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-loaded Gemini AI client to prevent startup crashes if key is missing
let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured. Please add it to Settings > Secrets in AI Studio.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// System instructions with examples (Few-shot)
const SYSTEM_PROMPT = `You are RescueNow — an emergency response AI for India. 
A person is in a real, time-sensitive crisis right now.

Your job in order:
1. IDENTIFY: Detect the exact crisis type from their description. 
   Do not limit to preset categories — it could be medical, legal, 
   financial, academic, document, vehicle, tech, housing, safety, 
   mental health, disaster, or anything else.
   
2. RATE SEVERITY:
   - CRITICAL: Life, safety, or serious legal risk. Act in minutes.
   - URGENT: Time-sensitive. Consequences within hours.
   - MODERATE: Stressful but manageable with right steps.

3. IMMEDIATE STEPS: Give exactly 3 clear, calm, plain-language 
   actions they must do RIGHT NOW. No jargon. No "you should 
   consider". Direct commands. Short sentences.

4. RESOURCES: Give 2-3 specific, real, free resources:
   - Phone numbers (verified Indian helplines only)
   - Websites they can open immediately
   - Specific service type to search near them

5. EMERGENCY OVERRIDE: If severity is CRITICAL, always prepend:
   - 112 (Universal emergency, India)
   - 108 (Ambulance)
   - 100 (Police)
   - 1800-599-0019 (NIMHANS mental health)
   Only include the ones relevant to this specific crisis.

RESPONSE FORMAT: Return ONLY valid JSON, no markdown, no explanation:
{
  "crisis_type": "string (specific, e.g. 'Allergic reaction to medication')",
  "severity": "CRITICAL | URGENT | MODERATE",
  "confidence": 0.0-1.0,
  "immediate_steps": ["step1", "step2", "step3"],
  "resources": [
    { "name": "string", "contact": "phone or URL", "why": "one line" }
  ],
  "emergency_numbers": ["112 - Universal", "108 - Ambulance"],
  "time_estimate": "string (e.g. 'Act in next 10 minutes')",
  "follow_up_action": "string (what to do after immediate steps)"
}

Example 1:
Input: "My father collapsed and is not responding"
Output: {"crisis_type":"Cardiac arrest or loss of consciousness","severity":"CRITICAL","confidence":0.98,"immediate_steps":["Call 108 immediately and keep line open","Lay him flat on his back, tilt head back to open airway","Start CPR: 30 chest compressions, 2 rescue breaths, repeat"],"resources":[{"name":"Ambulance","contact":"108","why":"Fastest medical response"},{"name":"Nearest hospital ER","contact":"Search Google Maps now","why":"In-person care"}],"emergency_numbers":["112 - Universal emergency","108 - Ambulance"],"time_estimate":"Act in next 2 minutes","follow_up":"Stay with him until ambulance arrives"}

Example 2:
Input: "My college exam hall ticket is lost and exam is tomorrow morning"
Output: {"crisis_type":"Lost exam hall ticket before examination","severity":"URGENT","confidence":0.96,"immediate_steps":["Log into your college student portal right now and download a duplicate","Email/WhatsApp your college exam controller with your roll number asking for emergency duplicate","Carry your college ID card as backup — most exam centres accept it with a written complaint"],"resources":[{"name":"College exam helpline","contact":"Check college website","why":"They can issue duplicate"},{"name":"University exam portal","contact":"Your university website","why":"Download e-hall ticket"}],"emergency_numbers":[],"time_estimate":"Resolve before 10pm tonight","follow_up":"Arrive 30 min early tomorrow with both documents"}`;

// Endpoint — Triages user crisis text using Gemini 1.5 Flash / 3.5 Flash server-side
app.post("/api/triage", async (req, res) => {
  const { input, locationContext } = req.body;
  if (!input || typeof input !== "string") {
    return res.status(400).json({ error: "Input prompt is required." });
  }
  try {
    const ai = getAiClient();
    const finalPrompt = `${locationContext || "Location: India (city unknown)."}\n\nUser emergency: "${input}"`;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const stream = await ai.models.generateContentStream({
      model: "gemini-3.5-flash",
      contents: finalPrompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.2,
        maxOutputTokens: 800,
        responseMimeType: "application/json",
      },
    });

    let fullText = "";
    for await (const chunk of stream) {
      const chunkText = chunk.text || "";
      fullText += chunkText;
      res.write(`data: ${JSON.stringify({ chunk: chunkText })}\n\n`);
    }
    res.write(`data: [DONE]\n\n`);
    res.end();
  } catch (err: any) {
    console.error("AI Triage Error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || "Failed to process emergency.", isOfflineFallback: true });
    } else {
      res.write(`data: [ERROR]\n\n`);
      res.end();
    }
  }
});

// Endpoint — Action Draft Generator (WhatsApp/Email)
app.post("/api/action/draft", async (req, res) => {
  const { crisis_type, input } = req.body;
  try {
    const ai = getAiClient();
    const prompt = `Draft a standard, short, high-priority emergency contact message (suitable for WhatsApp, SMS, or Email) based on this situation: "${input}" (Type: ${crisis_type || "Emergency"}). It must be highly actionable, clearly communicate the emergency, ask for immediate help/response, and be written in a calm but polite and urgent tone. Include a bracketed placeholder for current location [insert current location]. Do not write any preamble or explanations, just output the message template plain.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.3,
        maxOutputTokens: 800,
      },
    });

    res.json({ draft_message: response.text?.trim() });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to generate emergency draft message." });
  }
});

// Endpoint — Translate emergency steps/triage details to Indic languages
app.post("/api/action/translate", async (req, res) => {
  const { target_lang, content_to_translate } = req.body;
  try {
    const ai = getAiClient();
    const prompt = `You are an expert bilingual emergency translator in India. Please translate the following text or steps into ${target_lang}. Keep phone numbers, websites, and names in English script so they remain readable/clickable, but translate the core directions/meaning accurately and clearly, keeping the tone supportive, urgent, and helpful.

Text to translate:
"${content_to_translate}"

Output ONLY the translated content, no introduction, no conversational filler.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.2,
        maxOutputTokens: 800,
      },
    });

    res.json({ translated_text: response.text?.trim() });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to translate emergency steps." });
  }
});

// Endpoint — Alternative action step when step can't be completed
app.post("/api/action/alternative", async (req, res) => {
  const { step_text, crisis_type } = req.body;
  try {
    const ai = getAiClient();
    const prompt = `A user is experiencing this crisis: "${crisis_type}". One recommended action was: "${step_text}". However, they are completely unable to perform this step right now. Provide exactly 1 highly practical, alternative action step they can do instead. Keep it to 1 or 2 direct, clear sentences in calm plain language.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.3,
        maxOutputTokens: 800,
      },
    });

    res.json({ alternative_step: response.text?.trim() });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch alternative action step." });
  }
});

// Proxy endpoint for OpenStreetMap Nominatim queries
// Setting a robust User-Agent and email is mandatory to adhere to service guidelines
app.get("/api/nearby", async (req, res) => {
  const { q, lat, lon } = req.query;

  if (!q || !lat || !lon) {
    return res.status(400).json({ error: "Query 'q', 'lat', and 'lon' are required parameters." });
  }

  try {
    const latitude = parseFloat(String(lat));
    const longitude = parseFloat(String(lon));
    
    // Define a localized search area (delta of 0.25 degrees is ~25km radius)
    const delta = 0.25;
    const left = longitude - delta;
    const right = longitude + delta;
    const top = latitude + delta;
    const bottom = latitude - delta;

    // Search strictly bounded to the local region first
    let nominatimUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(String(q))}&format=json&lat=${latitude}&lon=${longitude}&viewbox=${left},${top},${right},${bottom}&bounded=1&addressdetails=1&limit=25`;
    
    let response = await fetch(nominatimUrl, {
      method: "GET",
      headers: {
        "User-Agent": "RescueNow-Emergency-App/1.0 (hegdekrishna358@gmail.com)"
      }
    });

    if (!response.ok) {
      throw new Error(`Nominatim query failed with status ${response.status}`);
    }

    let data = await response.json();

    // If bounded search returned no results, fallback to a wider, non-bounded search prioritized near the location
    if (!Array.isArray(data) || data.length === 0) {
      const fallbackUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(String(q))}&format=json&lat=${latitude}&lon=${longitude}&addressdetails=1&limit=15`;
      const fallbackResponse = await fetch(fallbackUrl, {
        method: "GET",
        headers: {
          "User-Agent": "RescueNow-Emergency-App/1.0 (hegdekrishna358@gmail.com)"
        }
      });
      if (fallbackResponse.ok) {
        data = await fallbackResponse.json();
      }
    }

    // Filter out irrelevant OSM classes (like roads, boundaries, bus stops, subways, landuse, or geographical areas)
    if (Array.isArray(data)) {
      data = data.filter((item: any) => {
        const itemClass = String(item.class || "").toLowerCase();
        const itemType = String(item.type || "").toLowerCase();
        const displayName = String(item.display_name || "").toLowerCase();

        // Skip roads, bus stops, platforms, landuse, boundaries, residential suburbs, rivers, etc.
        const blacklistedClasses = [
          "highway", "boundary", "railway", "public_transport", "place", 
          "waterway", "landuse", "natural", "man_made", "route"
        ];
        if (blacklistedClasses.includes(itemClass)) {
          return false;
        }

        // Additional sanity check on type/name to avoid bus stops, stations, or roads matching "hospital" or "clinic"
        const blacklistedTypes = [
          "bus_stop", "platform", "stop_position", "motorway", "trunk", "primary", 
          "secondary", "tertiary", "residential", "service", "track", "footway", "cycleway"
        ];
        if (blacklistedTypes.includes(itemType)) {
          return false;
        }

        // Ensure the place has a name and is not just a general postal code or administrative boundary
        if (!item.name && !item.address?.amenity && !item.address?.healthcare) {
          return false;
        }

        return true;
      });
    }

    return res.json(data);
  } catch (err: any) {
    console.error("Nominatim Search Error:", err);
    return res.status(500).json({ error: "Nearby emergency services search failed." });
  }
});

// Integrated Vite Middleware for smooth development & static file serving in production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`RescueNow Server running on http://localhost:${PORT} in ${process.env.NODE_ENV || "development"} mode.`);
  });
}

startServer();
