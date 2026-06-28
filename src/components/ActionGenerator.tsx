import { useState, useEffect } from "react";
import { TriageResult } from "../types";
import { Copy, Check, Share2, Download, Languages, HelpCircle, FileText, Sparkles, PhoneCall } from "lucide-react";

interface ActionGeneratorProps {
  triageData: TriageResult;
  userInput: string;
}

export default function ActionGenerator({ triageData, userInput }: ActionGeneratorProps) {
  const { crisis_type, immediate_steps, follow_up_action, severity, emergency_numbers } = triageData;

  const [draftMessage, setDraftMessage] = useState("");
  const [draftLoading, setDraftLoading] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);
  
  const [altSteps, setAltSteps] = useState<Record<number, string>>({});
  const [altLoading, setAltLoading] = useState<Record<number, boolean>>({});

  const [translateLang, setTranslateLang] = useState("");
  const [translatedData, setTranslatedData] = useState<string>("");
  const [translateLoading, setTranslateLoading] = useState(false);
  const [copiedTranslation, setCopiedTranslation] = useState(false);

  // Auto-generate the draft message on load
  useEffect(() => {
    generateEmergencyDraft();
  }, [userInput, crisis_type]);

  const generateEmergencyDraft = async () => {
    setDraftLoading(true);
    try {
      const response = await fetch("/api/action/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ crisis_type, input: userInput }),
      });
      const data = await response.json();
      if (data.draft_message) {
        setDraftMessage(data.draft_message);
      } else {
        setDraftMessage(`EMERGENCY: I am experiencing "${userInput || crisis_type}". Status: ${severity}. Need immediate assistance. Current Location: [insert current location]`);
      }
    } catch {
      setDraftMessage(`EMERGENCY ALERT: I am facing a crisis (${crisis_type}). Current Location: [insert current location]. Please send assistance or contact me urgently.`);
    } finally {
      setDraftLoading(false);
    }
  };

  const getAlternativeStep = async (stepIndex: number, stepText: string) => {
    setAltLoading((prev) => ({ ...prev, [stepIndex]: true }));
    try {
      const response = await fetch("/api/action/alternative", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step_text: stepText, crisis_type }),
      });
      const data = await response.json();
      if (data.alternative_step) {
        setAltSteps((prev) => ({ ...prev, [stepIndex]: data.alternative_step }));
      } else {
        setAltSteps((prev) => ({ ...prev, [stepIndex]: "Alternative: Look for any crowd, shop, or bystanders nearby and call aloud for help." }));
      }
    } catch {
      setAltSteps((prev) => ({ ...prev, [stepIndex]: "Alternative: Find a public official, police desk, security, or dial 112 from any standard handset." }));
    } finally {
      setAltLoading((prev) => ({ ...prev, [stepIndex]: false }));
    }
  };

  const translateEmergencySteps = async (lang: string) => {
    if (!lang) {
      setTranslatedData("");
      return;
    }
    setTranslateLoading(true);
    setTranslateLang(lang);
    
    const stepsContent = `
CRISIS TYPE: ${crisis_type}
SEVERITY: ${severity}
IMMEDIATE STEPS:
1. ${immediate_steps[0]}
2. ${immediate_steps[1]}
3. ${immediate_steps[2]}
Draft Message: ${draftMessage}
`.trim();

    try {
      const response = await fetch("/api/action/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_lang: lang, content_to_translate: stepsContent }),
      });
      const data = await response.json();
      if (data.translated_text) {
        setTranslatedData(data.translated_text);
      } else {
        setTranslatedData(`[Translation Failed] Please copy English steps below.`);
      }
    } catch {
      setTranslatedData(`[Network error] Translation not available offline. Please use standard English guides.`);
    } finally {
      setTranslateLoading(false);
    }
  };

  const handleCopyText = (text: string, setCopied: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareViaWhatsApp = (text: string) => {
    const encodedVal = encodeURIComponent(text);
    window.open(`https://api.whatsapp.com/send?text=${encodedVal}`, "_blank");
  };

  // TXT checklist downloader
  const downloadChecklistFile = () => {
    const content = `RESCUENOW EMERGENCY CHECKLIST
===========================================
CRISIS DETECTED: ${crisis_type.toUpperCase()}
SEVERITY LEVEL:  ${severity.toUpperCase()}
TIME ESTIMATE:   ${triageData.time_estimate || "IMMEDIATE"}
===========================================

IMMEDIATE INSTRUCTIONS:
[ ] Step 1: ${immediate_steps[0]}
${altSteps[0] ? `    >> ALTERNATIVE ACTION: ${altSteps[0]}\n` : ""}
[ ] Step 2: ${immediate_steps[1]}
${altSteps[1] ? `    >> ALTERNATIVE ACTION: ${altSteps[1]}\n` : ""}
[ ] Step 3: ${immediate_steps[2]}
${altSteps[2] ? `    >> ALTERNATIVE ACTION: ${altSteps[2]}\n` : ""}

FOLLOW UP:
${follow_up_action}

RESOURCE CONTACTS:
${emergency_numbers.length > 0 ? `Emergency Line Support: ${emergency_numbers.join(", ")}\n` : "National Emergency Support: dial 112\n"}${triageData.resources.map(r => `- ${r.name} (${r.contact}): ${r.why}`).join("\n")}

-------------------------------------------
This checklist is offline-compatible. Stay safe.
Generated via RescueNow India AI.
`;

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `RescueNow_Action_Plan_${severity}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Emergency Message Drafter */}
      <div id="draft-box-section" className="bg-stone-900 border border-stone-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="h-5.5 w-5.5 bg-cyan-900 text-cyan-400 rounded-lg flex items-center justify-center font-bold text-xs">💬</span>
            <h3 className="font-display font-semibold text-lg text-stone-100">Draft Emergency Message</h3>
          </div>
          <span className="text-xs text-stone-400 font-mono">Ready to Copy & Send</span>
        </div>

        {draftLoading ? (
          <div className="py-8 text-center text-stone-400 text-sm flex flex-col items-center gap-2">
            <span className="border-2 border-stone-700 border-t-cyan-500 rounded-full h-6 w-6 animate-spin"></span>
            Generating rapid draft message...
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              className="w-full bg-stone-950 border border-stone-800 rounded-lg p-3 text-stone-200 text-sm focus:outline-none focus:border-stone-700 resize-none h-28 font-mono leading-relaxed"
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              placeholder="Draft message will appear here..."
            />
            
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                onClick={() => handleCopyText(draftMessage, setCopiedDraft)}
                className="bg-stone-850 hover:bg-stone-800 border border-stone-700 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition text-stone-200"
              >
                {copiedDraft ? <Check className="h-3.5 w-3.5 text-emerald-400 animate-scale-up" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedDraft ? "Copied" : "Copy Message"}
              </button>
              <button
                onClick={() => shareViaWhatsApp(draftMessage)}
                className="bg-emerald-600 hover:bg-emerald-700 py-1.5 px-3 rounded-lg text-xs font-bold text-white flex items-center gap-1.5 transition"
              >
                <Share2 className="h-3.5 w-3.5" />
                WhatsApp Message
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. Downloadable Action Checklist */}
      <div id="checklist-download-section" className="bg-stone-900 border border-stone-800 rounded-xl p-5 shadow-lg flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h4 className="font-display font-semibold text-stone-100 flex items-center gap-2">
            <FileText className="h-5 w-5 text-amber-500" />
            Download Offline Guide
          </h4>
          <p className="text-stone-400 text-xs">Save the entire 3-step actionable crisis manual on your phone storage for offline use.</p>
        </div>
        <button
          onClick={downloadChecklistFile}
          className="bg-stone-800 hover:bg-amber-600 text-stone-100 py-2.5 px-4 rounded-xl text-sm font-bold flex items-center gap-2 border border-stone-700 hover:border-amber-500 whitespace-nowrap active:scale-95 transition shadow-md group"
        >
          <Download className="h-4 w-4 group-hover:translate-y-0.5 transition-transform" />
          Download TXT
        </button>
      </div>

      {/* 3. "What if I can't do step X?" (Alternatives solver) */}
      <div id="alternatives-solver-section" className="bg-stone-900 border border-stone-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex items-center gap-2 border-b border-stone-800 pb-3">
          <HelpCircle className="h-5.5 w-5.5 text-rose-400" />
          <h3 className="font-display font-semibold text-lg text-stone-100">Step Inability Helper</h3>
        </div>
        
        <p className="text-xs text-stone-400 leading-relaxed">
          If one of your primary actions is blocked (lack of internet, tools, or physical limitations), request an alternative approach below:
        </p>

        <div className="space-y-3.5 mt-2">
          {immediate_steps.map((step, idx) => (
            <div key={idx} className="border border-stone-800/80 rounded-lg p-3 bg-stone-950/40 space-y-2">
              <div className="flex items-start justify-between gap-3 text-sm">
                <span className="text-stone-300 font-medium">
                  <span className="text-rose-400 font-bold mr-1">#{idx + 1}:</span> {step}
                </span>
                <button
                  onClick={() => getAlternativeStep(idx, step)}
                  disabled={altLoading[idx]}
                  className="bg-stone-800/60 hover:bg-stone-850 text-xs text-rose-400 font-semibold py-1 px-2.5 rounded-md border border-stone-700/60 transition whitespace-nowrap flex items-center gap-1 hover:border-rose-500/30"
                >
                  <Sparkles className="h-3 w-3" />
                  {altLoading[idx] ? "Computing..." : "Can't do this"}
                </button>
              </div>

              {altLoading[idx] && (
                <div className="text-xs text-stone-400 animate-pulse flex items-center gap-1.5 pl-4 py-1">
                  <span className="border border-stone-700 border-t-rose-400 rounded-full h-3.5 w-3.5 animate-spin"></span>
                  Looking up backup protocol...
                </div>
              )}

              {altSteps[idx] && (
                <div className="bg-rose-950/20 border-l-2 border-rose-500 rounded-r-md p-2.5 text-xs text-rose-300 animate-fade-in">
                  <span className="font-bold flex items-center gap-1 text-rose-300 mb-0.5">
                    💡 RECOMMENDED ALTERNATIVE:
                  </span>
                  {altSteps[idx]}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 4. Language Translation (Hindi/Tamil/Telugu) */}
      <div id=" indic-translation-section" className="bg-stone-900 border border-stone-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <Languages className="h-5.5 w-5.5 text-teal-400" />
            <h3 className="font-display font-semibold text-lg text-stone-100">Translate to Indic Language</h3>
          </div>
          <span className="h-2 w-2 rounded-full bg-teal-400"></span>
        </div>

        <div className="flex flex-wrap gap-2">
          {["Hindi", "Tamil", "Telugu"].map((lang) => (
            <button
              key={lang}
              onClick={() => translateEmergencySteps(lang)}
              disabled={translateLoading}
              className={`py-1.5 px-3.5 rounded-lg text-xs font-bold border transition ${
                translateLang === lang
                  ? "bg-teal-500 text-stone-950 border-teal-400 shadow-md"
                  : "bg-stone-950 hover:bg-stone-850 text-stone-200 border-stone-800 hover:border-stone-700"
              }`}
            >
              {lang}
            </button>
          ))}
          {translateLang && !translateLoading && (
            <button
              onClick={() => {
                setTranslateLang("");
                setTranslatedData("");
              }}
              className="text-stone-400 text-xs hover:text-stone-300 underline py-1.5 px-2"
            >
              Clear
            </button>
          )}
        </div>

        {translateLoading && (
          <div className="py-6 text-center text-stone-400 text-xs flex flex-col items-center gap-2 justify-center">
            <span className="border-2 border-stone-700 border-t-teal-400 rounded-full h-5 w-5 animate-spin"></span>
            Translating core directives and drafts to {translateLang}...
          </div>
        )}

        {translatedData && !translateLoading && (
          <div className="bg-stone-950 border border-stone-800 p-3.5 rounded-lg text-stone-200 text-xs font-mono space-y-3 leading-relaxed whitespace-pre-wrap animate-fade-in select-all">
            {translatedData}
            <div className="flex justify-end gap-2 border-t border-stone-900 pt-2">
              <button
                onClick={() => handleCopyText(translatedData, setCopiedTranslation)}
                className="bg-stone-900 hover:bg-stone-850 border border-stone-800 py-1.5 px-3 rounded-md font-sans text-[10px] font-bold flex items-center gap-1 transition text-stone-300"
              >
                {copiedTranslation ? <Check className="h-3 w-3 text-teal-400" /> : <Copy className="h-3 w-3" />}
                {copiedTranslation ? "Copied" : "Copy Translation"}
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
