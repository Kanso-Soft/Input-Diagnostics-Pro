import React, { useState, useEffect } from "react";
import { LANGUAGE_OPTIONS, useI18n } from "../i18n";
import { getVersion } from "@tauri-apps/api/app";
import { load, Store } from "@tauri-apps/plugin-store";
import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";
import { ModalShell } from "./ModalShell";
import { 
  Settings as SettingsIcon, 
  Sliders, 
  HelpCircle, 
  Monitor, 
  RotateCcw, 
  Check, 
  Volume2
} from "lucide-react";

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
  chatterThreshold: number;
  doubleClickThreshold: number;
  kbHoldThreshold: number;
  mouseHoldThreshold: number;
  onChatterThresholdChange: (val: number) => void;
  onDoubleClickThresholdChange: (val: number) => void;
  onKbHoldThresholdChange: (val: number) => void;
  onMouseHoldThresholdChange: (val: number) => void;
  alwaysCapture: boolean;
  onAlwaysCaptureChange: (val: boolean) => void;
  soundEnabled?: boolean;
  onSoundEnabledChange?: (val: boolean) => void;
}

export const Settings: React.FC<SettingsProps> = React.memo(({
  isOpen,
  onClose,
  chatterThreshold,
  doubleClickThreshold,
  kbHoldThreshold,
  mouseHoldThreshold,
  onChatterThresholdChange,
  onDoubleClickThresholdChange,
  onKbHoldThresholdChange,
  onMouseHoldThresholdChange,
  alwaysCapture,
  onAlwaysCaptureChange,
  soundEnabled = false,
  onSoundEnabledChange,
}) => {
  const { t, lang, setLang } = useI18n();
  const [activeTab, setActiveTab] = useState<'general' | 'thresholds' | 'faq'>('general');
  const [minimizeToTray, setMinimizeToTray] = useState(false);
  const [autostart, setAutostart] = useState(false);
  const [store, setStore] = useState<Store | null>(null);
  const [appVersion, setAppVersion] = useState("");

  useEffect(() => {
    void getVersion().then(setAppVersion).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const initStore = async () => {
      try {
        const s = await load("settings.json", { autoSave: true });
        const val = await s.get<boolean>("minimize_to_tray");
        const auto = await isEnabled();
        if (active) {
          setStore(s);
          if (val != null) setMinimizeToTray(val);
          setAutostart(auto);
        }
      } catch (err) {
        console.error("Failed to load store:", err);
      }
    };
    initStore();
    return () => {
      active = false;
    };
  }, []);

  const handleToggleTray = async () => {
    const newVal = !minimizeToTray;
    setMinimizeToTray(newVal);
    if (store) {
      await store.set("minimize_to_tray", newVal);
      await store.save();
    }
  };

  const handleToggleAutostart = async () => {
    try {
      if (autostart) {
        await disable();
        setAutostart(false);
      } else {
        await enable();
        setAutostart(true);
      }
    } catch (e) {
      console.error("Failed to toggle autostart", e);
    }
  };

  const updateThreshold = async (
    key: string,
    val: number,
    setter: (v: number) => void,
  ) => {
    setter(val);
    if (store) {
      await store.set(key, val);
      await store.save();
    }
  };

  const handleResetDefaults = async () => {
    updateThreshold("chatterThreshold", 25, onChatterThresholdChange);
    updateThreshold("doubleClickThreshold", 25, onDoubleClickThresholdChange);
    updateThreshold("kbHoldThreshold", 500, onKbHoldThresholdChange);
    updateThreshold("mouseHoldThreshold", 500, onMouseHoldThresholdChange);
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={t("settings")}
      subtitle={t("settingsSubtitle")}
      icon={<SettingsIcon size={18} />}
      maxWidthClass="max-w-4xl"
      footer={
        <div className="flex items-center justify-between w-full select-none">
          <button
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>{t("resetDefaults")}</span>
          </button>

          {appVersion && <span className="shrink-0 font-mono text-xs text-slate-400">v{appVersion}</span>}

          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 hover:text-cyan-200 transition-all cursor-pointer"
          >
            <Check size={14} />
            <span>{t("done")}</span>
          </button>
        </div>
      }
    >
      {/* ── Desktop 2-Column Split Layout ───────────────────── */}
      <div className="flex flex-row gap-6 min-h-[420px]">
        
        {/* Left Sidebar Tabs (240px) */}
        <div className="w-[240px] flex-shrink-0 flex flex-col gap-2 border-r border-white/5 pr-4 select-none">
          <button
            onClick={() => setActiveTab('general')}
            className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left ${
              activeTab === 'general' 
                ? 'bg-sky-500/15 text-cyan-300 font-bold shadow-sm' 
                : 'text-slate-400 hover:bg-[#141b2f] hover:text-slate-200'
            }`}
          >
            <Monitor size={18} className={activeTab === 'general' ? 'text-cyan-400' : 'text-slate-500'} />
            <span>{t("tabGeneralSystem")}</span>
          </button>

          <button
            onClick={() => setActiveTab('thresholds')}
            className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left ${
              activeTab === 'thresholds' 
                ? 'bg-sky-500/15 text-cyan-300 font-bold shadow-sm' 
                : 'text-slate-400 hover:bg-[#141b2f] hover:text-slate-200'
            }`}
          >
            <Sliders size={18} className={activeTab === 'thresholds' ? 'text-cyan-400' : 'text-slate-500'} />
            <span>{t("tabDiagnosticThresholds")}</span>
          </button>

          <button
            onClick={() => setActiveTab('faq')}
            className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer text-left ${
              activeTab === 'faq' 
                ? 'bg-sky-500/15 text-cyan-300 font-bold shadow-sm' 
                : 'text-slate-400 hover:bg-[#141b2f] hover:text-slate-200'
            }`}
          >
            <HelpCircle size={18} className={activeTab === 'faq' ? 'text-cyan-400' : 'text-slate-500'} />
            <span>{t("faqTitle")}</span>
          </button>

          <div className="mt-auto pt-4 border-t border-white/5">
            <div className="p-3.5 rounded-xl bg-[#12182b] flex flex-col gap-1">
              <span className="text-xs font-bold text-slate-200">Input Diagnostics</span>
              <span className="text-xs text-slate-500 font-mono">Build 2026.11.13 Desktop</span>
            </div>
          </div>
        </div>

        {/* Right Content Panel */}
        <div className="flex-1 min-w-0 flex flex-col">
          
          {/* TAB 1: General & System */}
          {activeTab === 'general' && (
            <div className="flex flex-col gap-4 animate-in fade-in duration-100">
              <div className="pb-2 border-b border-white/5">
                <h3 className="text-base font-bold text-white">{t("generalEnvTitle")}</h3>
                <p className="text-xs text-slate-400">{t("generalEnvDesc")}</p>
              </div>

              {/* Language Switch */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-[#12182b]">
                <div>
                  <div className="text-sm font-bold text-slate-100">{t("languageSectionTitle")}</div>
                  <div className="text-xs text-slate-400">{t("languageSectionDesc")}</div>
                </div>
                <div className="flex bg-[#161e34] p-1 rounded-xl gap-1">
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setLang(opt.id)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ${
                        lang === opt.id ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Autostart Toggle */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-[#12182b]">
                <div>
                  <div className="text-sm font-bold text-slate-100">{t("autostart")}</div>
                  <div className="text-xs text-slate-400">{t("autostartDesc")}</div>
                </div>
                <button
                  onClick={handleToggleAutostart}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                    autostart ? 'bg-cyan-500' : 'bg-[#1e273f]'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                    autostart ? 'left-7' : 'left-1'
                  }`} />
                </button>
              </div>

              {/* Minimize to Tray Toggle */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-[#12182b]">
                <div>
                  <div className="text-sm font-bold text-slate-100">{t("minimizeToTray")}</div>
                  <div className="text-xs text-slate-400">{t("minimizeToTrayDesc")}</div>
                </div>
                <button
                  onClick={handleToggleTray}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                    minimizeToTray ? 'bg-cyan-500' : 'bg-[#1e273f]'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                    minimizeToTray ? 'left-7' : 'left-1'
                  }`} />
                </button>
              </div>

              {/* Global Capture Mode Toggle */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-[#12182b]">
                <div>
                  <div className="text-sm font-bold text-slate-100">{t("globalCaptureMode")}</div>
                  <div className="text-xs text-slate-400">{t("globalCaptureDesc")}</div>
                </div>
                <button
                  onClick={() => onAlwaysCaptureChange(!alwaysCapture)}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                    alwaysCapture ? 'bg-cyan-500' : 'bg-[#1e273f]'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                    alwaysCapture ? 'left-7' : 'left-1'
                  }`} />
                </button>
              </div>

              {/* Optional Sound FX Toggle */}
              {onSoundEnabledChange && (
                <div className="flex items-center justify-between p-4 rounded-xl bg-[#12182b]">
                  <div className="flex items-center gap-2.5">
                    <Volume2 size={18} className="text-cyan-400" />
                    <div>
                      <div className="text-sm font-bold text-slate-100">{t("audioFeedbackFxTitle")}</div>
                      <div className="text-xs text-slate-400">{t("audioFeedbackFxDesc")}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => onSoundEnabledChange(!soundEnabled)}
                    className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                      soundEnabled ? 'bg-cyan-500' : 'bg-[#1e273f]'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                      soundEnabled ? 'left-7' : 'left-1'
                    }`} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Diagnostic Thresholds */}
          {activeTab === 'thresholds' && (
            <div className="flex flex-col gap-4 animate-in fade-in duration-100">
              <div className="pb-2 border-b border-white/5">
                <h3 className="text-base font-bold text-white">{t("thresholdsTitle")}</h3>
                <p className="text-xs text-slate-400">{t("thresholdsDesc")}</p>
              </div>

              {/* Chatter Threshold */}
              <div className="p-4 rounded-xl bg-[#12182b] flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-slate-100">{t("chatterThreshold")}</div>
                  <div className="text-sm font-mono tabular-nums font-bold text-cyan-400">
                    {chatterThreshold} ms
                  </div>
                </div>
                <div className="text-xs text-slate-400">{t("chatterDesc")}</div>
                <input
                  type="range"
                  min="5"
                  max="100"
                  step="1"
                  value={chatterThreshold}
                  onChange={(e) => updateThreshold("chatterThreshold", Number(e.target.value), onChatterThresholdChange)}
                  className="w-full accent-cyan-400 cursor-pointer mt-1"
                />
              </div>

              {/* Double-Click Threshold */}
              <div className="p-4 rounded-xl bg-[#12182b] flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-slate-100">{t("doubleClickThreshold")}</div>
                  <div className="text-sm font-mono tabular-nums font-bold text-cyan-400">
                    {doubleClickThreshold} ms
                  </div>
                </div>
                <div className="text-xs text-slate-400">{t("doubleClickDesc")}</div>
                <input
                  type="range"
                  min="5"
                  max="100"
                  step="1"
                  value={doubleClickThreshold}
                  onChange={(e) => updateThreshold("doubleClickThreshold", Number(e.target.value), onDoubleClickThresholdChange)}
                  className="w-full accent-cyan-400 cursor-pointer mt-1"
                />
              </div>

              {/* Keyboard Hold Threshold */}
              <div className="p-4 rounded-xl bg-[#12182b] flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-slate-100">{t("kbHoldThreshold")}</div>
                  <div className="text-sm font-mono tabular-nums font-bold text-violet-400">
                    {kbHoldThreshold} ms
                  </div>
                </div>
                <div className="text-xs text-slate-400">{t("kbHoldDesc")}</div>
                <input
                  type="range"
                  min="100"
                  max="2000"
                  step="50"
                  value={kbHoldThreshold}
                  onChange={(e) => updateThreshold("kbHoldThreshold", Number(e.target.value), onKbHoldThresholdChange)}
                  className="w-full accent-violet-400 cursor-pointer mt-1"
                />
              </div>

              {/* Mouse Hold Threshold */}
              <div className="p-4 rounded-xl bg-[#12182b] flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-slate-100">{t("mouseHoldThreshold")}</div>
                  <div className="text-sm font-mono tabular-nums font-bold text-violet-400">
                    {mouseHoldThreshold} ms
                  </div>
                </div>
                <div className="text-xs text-slate-400">{t("mouseHoldDesc")}</div>
                <input
                  type="range"
                  min="100"
                  max="2000"
                  step="50"
                  value={mouseHoldThreshold}
                  onChange={(e) => updateThreshold("mouseHoldThreshold", Number(e.target.value), onMouseHoldThresholdChange)}
                  className="w-full accent-violet-400 cursor-pointer mt-1"
                />
              </div>
            </div>
          )}

          {/* TAB 3: FAQ & Color Legend */}
          {activeTab === 'faq' && (
            <div className="flex flex-col gap-4 animate-in fade-in duration-100">
              <div className="pb-2 border-b border-white/5">
                <h3 className="text-base font-bold text-white">{t("faqTitle")}</h3>
                <p className="text-xs text-slate-400">{t("faqGuideDesc")}</p>
              </div>

              <div className="flex flex-col gap-2.5">
                <div className="p-3.5 rounded-xl bg-[#12182b] flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-500 to-violet-500 shrink-0 shadow-sm" />
                  <div>
                    <div className="text-sm font-bold text-white">{t("colorGradient")}</div>
                    <div className="text-xs text-slate-400">{t("colorGradientDesc")}</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#12182b] flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-rose-500 shrink-0 shadow-sm" />
                  <div>
                    <div className="text-sm font-bold text-rose-300">{t("colorRed")}</div>
                    <div className="text-xs text-slate-400">{t("colorRedDesc")}</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#12182b] flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-violet-500 shrink-0 shadow-sm" />
                  <div>
                    <div className="text-sm font-bold text-violet-300">{t("colorPurple")}</div>
                    <div className="text-xs text-slate-400">{t("colorPurpleDesc")}</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#12182b] flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg border-2 border-violet-400 bg-transparent shrink-0 shadow-sm" />
                  <div>
                    <div className="text-sm font-bold text-violet-300">{t("colorPurpleOutline")}</div>
                    <div className="text-xs text-slate-400">{t("colorPurpleOutlineDesc")}</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#12182b] flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-r from-rose-500 to-violet-500 shrink-0 shadow-sm" />
                  <div>
                    <div className="text-sm font-bold text-rose-300">{t("colorRedPurple")}</div>
                    <div className="text-xs text-slate-400">{t("colorRedPurpleDesc")}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </ModalShell>
  );
});
