import { Minus, Monitor, Moon, Plus, Sun, X } from "lucide-react";
import type { Preferences, ThemeMode, PreviewFont } from "../lib/types";

interface SettingsPanelProps {
  prefs: Preferences;
  configDir: string;
  version: string;
  onUpdate: (partial: Partial<Preferences>) => void;
  onClose: () => void;
  onRevealConfig: () => void;
}

const themes: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "跟随系统", icon: Monitor },
  { value: "light", label: "浅色", icon: Sun },
  { value: "dark", label: "深色", icon: Moon },
];

const fonts: { value: PreviewFont; label: string; sample: string }[] = [
  { value: "serif", label: "衬线", sample: "Aa" },
  { value: "sans", label: "无衬线", sample: "Aa" },
  { value: "mono", label: "等宽", sample: "Aa" },
];

function Stepper({
  value,
  min,
  max,
  step = 1,
  suffix,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next));
  return (
    <div className="stepper">
      <button
        type="button"
        onClick={() => onChange(clamp(Number((value - step).toFixed(2))))}
        aria-label="减小"
        disabled={value <= min}
      >
        <Minus size={12} strokeWidth={2} />
      </button>
      <span className="stepper-value">
        {value}
        {suffix ? <em>{suffix}</em> : null}
      </span>
      <button
        type="button"
        onClick={() => onChange(clamp(Number((value + step).toFixed(2))))}
        aria-label="增大"
        disabled={value >= max}
      >
        <Plus size={12} strokeWidth={2} />
      </button>
    </div>
  );
}

function Toggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle ${checked ? "is-on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-thumb" />
    </button>
  );
}

export function SettingsPanel({
  prefs,
  configDir,
  version,
  onUpdate,
  onClose,
  onRevealConfig,
}: SettingsPanelProps) {
  return (
    <div className="popover settings-panel" role="dialog" aria-label="设置">
      <div className="popover-head">
        <h2>设置</h2>
        <button
          type="button"
          className="icon-button is-small"
          onClick={onClose}
          aria-label="关闭设置"
        >
          <X size={14} strokeWidth={1.8} />
        </button>
      </div>

      <div className="settings-scroll">
        <section className="settings-section">
          <h3>外观</h3>
          <div className="theme-options">
            {themes.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                className={`theme-option ${prefs.theme === value ? "is-active" : ""}`}
                onClick={() => onUpdate({ theme: value })}
                aria-pressed={prefs.theme === value}
              >
                <Icon size={15} strokeWidth={1.8} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="settings-section">
          <h3>阅读</h3>
          <div className="settings-row is-stacked">
            <span className="settings-label">正文字体</span>
            <div className="font-options">
              {fonts.map(({ value, label, sample }) => (
                <button
                  key={value}
                  type="button"
                  className={`font-option font-${value} ${prefs.previewFont === value ? "is-active" : ""}`}
                  onClick={() => onUpdate({ previewFont: value })}
                  aria-pressed={prefs.previewFont === value}
                >
                  <span className="font-sample">{sample}</span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="settings-row">
            <span className="settings-label">正文字号</span>
            <Stepper
              value={prefs.fontSize}
              min={13}
              max={26}
              suffix="px"
              onChange={(fontSize) => onUpdate({ fontSize })}
            />
          </div>

          <div className="settings-row">
            <span className="settings-label">行距</span>
            <div className="slider-row">
              <input
                type="range"
                min={1.4}
                max={2.2}
                step={0.05}
                value={prefs.lineHeight}
                onChange={(event) =>
                  onUpdate({ lineHeight: Number(event.target.value) })
                }
                aria-label="行距"
              />
              <span className="slider-value">{prefs.lineHeight.toFixed(2)}</span>
            </div>
          </div>

          <div className="settings-row">
            <span className="settings-label">行宽</span>
            <div className="slider-row">
              <input
                type="range"
                min={52}
                max={100}
                step={2}
                value={prefs.measure}
                onChange={(event) =>
                  onUpdate({ measure: Number(event.target.value) })
                }
                aria-label="正文行宽"
              />
              <span className="slider-value">{prefs.measure} 字符</span>
            </div>
          </div>
        </section>

        <section className="settings-section">
          <h3>编辑</h3>
          <div className="settings-row">
            <span className="settings-label">原稿字号</span>
            <Stepper
              value={prefs.editorFontSize}
              min={12}
              max={20}
              suffix="px"
              onChange={(editorFontSize) => onUpdate({ editorFontSize })}
            />
          </div>

          <div className="settings-row">
            <div>
              <span className="settings-label">同步滚动</span>
              <span className="settings-hint">原稿与成稿一起移动</span>
            </div>
            <Toggle
              checked={prefs.syncScroll}
              label="同步滚动"
              onChange={(syncScroll) => onUpdate({ syncScroll })}
            />
          </div>

          <div className="settings-row">
            <div>
              <span className="settings-label">自动保存</span>
              <span className="settings-hint">已有路径的文件，停顿后写入</span>
            </div>
            <Toggle
              checked={prefs.autoSave}
              label="自动保存"
              onChange={(autoSave) => onUpdate({ autoSave })}
            />
          </div>
        </section>
      </div>

      <div className="popover-foot">
        <span>mdreviewer {version || "0.1.0"}</span>
        <button
          type="button"
          className="config-link"
          onClick={onRevealConfig}
          title={configDir}
        >
          配置文件位置
        </button>
      </div>
    </div>
  );
}
