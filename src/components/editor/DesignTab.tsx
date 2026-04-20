"use client";

import { useState, useCallback, useEffect } from "react";
import { Type, Layers, Wand2, ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ─── Font catalogue ──────────────────────────────────────────────────────────

const FONTS_SANS = [
  { name: "Noto Sans KR", label: "노토 산스 KR — 가독성 최강" },
  { name: "Black Han Sans", label: "블랙 한 산스 — 임팩트 헤드라인" },
  { name: "Do Hyeon", label: "도현 — 모던 둥근체" },
  { name: "Jua", label: "주아 — 친근한 둥근체" },
  { name: "Nanum Gothic", label: "나눔 고딕 — 안정적인 본문" },
  { name: "Gmarket Sans", label: "지마켓 산스 — 마케팅 전용" },
];

const FONTS_SERIF = [
  { name: "Noto Serif KR", label: "노토 세리프 KR — 격조 있는 세리프" },
  { name: "Nanum Myeongjo", label: "나눔 명조 — 클래식 명조체" },
  { name: "Hahmlet", label: "햄릿 — 문학적 세리프" },
  { name: "Gamja Flower", label: "감자 플라워 — 손글씨 세리프" },
];

const GRADIENT_DIRS = [
  { arrow: "↓", value: "to bottom", label: "아래" },
  { arrow: "↑", value: "to top", label: "위" },
  { arrow: "→", value: "to right", label: "오른쪽" },
  { arrow: "←", value: "to left", label: "왼쪽" },
  { arrow: "↘", value: "to bottom right", label: "우하" },
  { arrow: "↙", value: "to bottom left", label: "좌하" },
  { arrow: "↗", value: "to top right", label: "우상" },
  { arrow: "↖", value: "to top left", label: "좌상" },
  { arrow: "○", value: "radial", label: "방사형" },
];

const BLEND_MODES = [
  "normal", "multiply", "screen", "overlay",
  "darken", "lighten", "color-burn", "color-dodge",
  "hard-light", "soft-light",
];

const WEIGHTS = [
  { label: "기본", value: "inherit" },
  { label: "얇게", value: "300" },
  { label: "보통", value: "400" },
  { label: "중간", value: "600" },
  { label: "굵게", value: "700" },
  { label: "최강", value: "900" },
];

// ─── Types ───────────────────────────────────────────────────────────────────

interface TypoStyle {
  fontFamily: string;
  letterSpacing: number; // em
  lineHeight: number;
  fontWeight: string;
  fontSizeScale: number; // multiplier vs original
}

interface GradientSettings {
  enabled: boolean;
  direction: string;
  color1: string;
  opacity1: number;
  color2: string;
  opacity2: number;
  blendMode: string;
}

interface DesignSettings {
  heading: TypoStyle;
  body: TypoStyle;
  gradient: GradientSettings;
}

// ─── Defaults ────────────────────────────────────────────────────────────────

const DEFAULT_HEADING: TypoStyle = {
  fontFamily: "",
  letterSpacing: -0.02,
  lineHeight: 1.1,
  fontWeight: "inherit",
  fontSizeScale: 1,
};

const DEFAULT_BODY: TypoStyle = {
  fontFamily: "",
  letterSpacing: 0,
  lineHeight: 1.6,
  fontWeight: "inherit",
  fontSizeScale: 1,
};

const DEFAULT_GRADIENT: GradientSettings = {
  enabled: false,
  direction: "to bottom",
  color1: "#000000",
  opacity1: 0.75,
  color2: "#000000",
  opacity2: 0,
  blendMode: "normal",
};

const DEFAULT_SETTINGS: DesignSettings = {
  heading: DEFAULT_HEADING,
  body: DEFAULT_BODY,
  gradient: DEFAULT_GRADIENT,
};

const DESIGN_TAG = "__oc_design__";
const GRADIENT_ID = "__oc_gradient__";
const REFLOW_TAG = "__oc_reflow__";

// ─── HTML helpers ─────────────────────────────────────────────────────────────

function hexToRgba(hex: string, opacity: number) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${opacity})`;
}

function parseSettingsFromHtml(html: string): DesignSettings {
  const m = html.match(/\/\*\s*__oc_design__:\s*(\{[\s\S]*?\})\s*\*\//);
  if (!m) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(m[1]) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function typoRules(style: TypoStyle): string {
  const rules: string[] = [];
  if (style.fontFamily)
    rules.push(`font-family: '${style.fontFamily}', sans-serif !important`);
  rules.push(`letter-spacing: ${style.letterSpacing.toFixed(4)}em !important`);
  rules.push(`line-height: ${style.lineHeight.toFixed(3)} !important`);
  if (style.fontWeight !== "inherit")
    rules.push(`font-weight: ${style.fontWeight} !important`);
  if (style.fontSizeScale !== 1)
    rules.push(`font-size: calc(1em * ${style.fontSizeScale.toFixed(3)}) !important`);
  return rules.join(";\n    ");
}

function gradientCss(g: GradientSettings): string {
  const c1 = hexToRgba(g.color1, g.opacity1);
  const c2 = hexToRgba(g.color2, g.opacity2);
  if (g.direction === "radial")
    return `radial-gradient(circle at center, ${c1}, ${c2})`;
  return `linear-gradient(${g.direction}, ${c1}, ${c2})`;
}

function buildDesignBlock(settings: DesignSettings): string {
  return `<style id="${DESIGN_TAG}">
/* __oc_design__: ${JSON.stringify(settings)} */

/* ── 제목 계열 ─────────────────────────────────── */
h1, h2, h3, h4, h5, h6,
[class*="title"],[class*="Title"],
[class*="heading"],[class*="Heading"],
[class*="headline"],[class*="display"],
[class*="line-bold"],[class*="lineBold"],
[class*="hero"],[class*="label"],
[class*="acc-text"],[class*="accText"],
[class*="main-text"],[class*="mainText"],
[class*="big"],[class*="large"] {
    ${typoRules(settings.heading)};
}

/* ── 본문 계열 ─────────────────────────────────── */
p, li, blockquote,
[class*="body"],[class*="Body"],
[class*="text"],[class*="Text"],
[class*="subtitle"],[class*="Subtitle"],
[class*="caption"],[class*="Caption"],
[class*="description"],[class*="desc"],
[class*="content"],[class*="info"],
[class*="sub"],[class*="copy"],
[class*="serif"],[class*="line-serif"],
[class*="paragraph"],[class*="detail"] {
    ${typoRules(settings.body)};
}

/* ── 자간 전체 적용 (letter-spacing은 레이아웃 영향 없음) ── */
* {
    letter-spacing: ${settings.heading.letterSpacing.toFixed(4)}em;
}
</style>`;
}

function buildGradientDiv(g: GradientSettings): string {
  if (!g.enabled) return "";
  return `<div id="${GRADIENT_ID}" style="position:absolute;inset:0;background:${gradientCss(g)};pointer-events:none;mix-blend-mode:${g.blendMode};z-index:100;"></div>`;
}

function stripBlock(html: string, id: string): string {
  return html.replace(new RegExp(`<style id="${id}">[\\s\\S]*?<\\/style>\\n?`, "g"), "");
}

function stripDiv(html: string, id: string): string {
  return html.replace(new RegExp(`<div id="${id}"[^>]*><\\/div>\\n?`, "g"), "");
}

function applyDesign(html: string, settings: DesignSettings): string {
  html = stripBlock(html, DESIGN_TAG);
  html = stripDiv(html, GRADIENT_ID);
  const style = buildDesignBlock(settings);
  const grad = buildGradientDiv(settings.gradient);
  return [style, grad, html].filter(Boolean).join("\n");
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-muted-foreground w-10 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="flex-1 h-1 accent-accent cursor-pointer"
      />
      <span className="text-[10px] font-mono w-12 text-right tabular-nums">
        {display(value)}
      </span>
    </div>
  );
}

function FontSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full text-xs border border-border rounded-md px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-accent"
    >
      <option value="">— 기존 폰트 유지 —</option>
      <optgroup label="산세리프 (Sans-serif)">
        {FONTS_SANS.map((f) => (
          <option key={f.name} value={f.name}>{f.label}</option>
        ))}
      </optgroup>
      <optgroup label="세리프 (Serif)">
        {FONTS_SERIF.map((f) => (
          <option key={f.name} value={f.name}>{f.label}</option>
        ))}
      </optgroup>
    </select>
  );
}

function TypoSection({
  title,
  style,
  defaultStyle,
  onChange,
}: {
  title: string;
  style: TypoStyle;
  defaultStyle: TypoStyle;
  onChange: (u: Partial<TypoStyle>) => void;
}) {
  const [open, setOpen] = useState(true);
  const isDirty =
    style.fontFamily !== defaultStyle.fontFamily ||
    Math.abs(style.letterSpacing - defaultStyle.letterSpacing) > 0.001 ||
    Math.abs(style.lineHeight - defaultStyle.lineHeight) > 0.01 ||
    style.fontWeight !== defaultStyle.fontWeight ||
    Math.abs(style.fontSizeScale - defaultStyle.fontSizeScale) > 0.01;

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <div
        className="w-full flex items-center justify-between px-3 py-2 bg-muted/30 hover:bg-muted/40 transition-colors cursor-pointer"
        role="button"
        tabIndex={0}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => e.key === "Enter" && setOpen(!open)}
      >
        <div className="flex items-center gap-2">
          <Type className="h-3 w-3 text-muted-foreground" />
          <span className="text-xs font-medium">{title}</span>
          {isDirty && (
            <span className="text-[9px] bg-accent/15 text-accent px-1 rounded">수정됨</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {isDirty && (
            <button
              className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              onClick={(e) => { e.stopPropagation(); onChange({ ...defaultStyle }); }}
              title="초기화"
            >
              <RotateCcw className="h-2.5 w-2.5" />
            </button>
          )}
          {open ? (
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
          )}
        </div>
      </div>

      {open && (
        <div className="p-3 space-y-3">
          <FontSelect value={style.fontFamily} onChange={(v) => onChange({ fontFamily: v })} />

          <Slider
            label="자간"
            value={style.letterSpacing}
            min={-0.1}
            max={0.3}
            step={0.005}
            display={(v) => `${(v * 100).toFixed(1)}%`}
            onChange={(v) => onChange({ letterSpacing: v })}
          />

          <Slider
            label="행간"
            value={style.lineHeight}
            min={0.7}
            max={2.5}
            step={0.05}
            display={(v) => v.toFixed(2)}
            onChange={(v) => onChange({ lineHeight: v })}
          />

          <Slider
            label="크기"
            value={style.fontSizeScale}
            min={0.4}
            max={2.0}
            step={0.05}
            display={(v) => `×${v.toFixed(2)}`}
            onChange={(v) => onChange({ fontSizeScale: v })}
          />

          <div>
            <p className="text-[10px] text-muted-foreground mb-1.5">굵기</p>
            <div className="flex gap-1 flex-wrap">
              {WEIGHTS.map((w) => (
                <button
                  key={w.value}
                  className={cn(
                    "text-[10px] px-2 py-0.5 rounded border transition-colors",
                    style.fontWeight === w.value
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-border hover:border-muted-foreground/50"
                  )}
                  onClick={() => onChange({ fontWeight: w.value })}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function GradientSection({
  gradient,
  onChange,
}: {
  gradient: GradientSettings;
  onChange: (u: Partial<GradientSettings>) => void;
}) {
  const preview = gradientCss(gradient);

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30">
        <div className="flex items-center gap-2">
          <Layers className="h-3 w-3 text-muted-foreground" />
          <span className="text-xs font-medium">그라데이션 오버레이</span>
        </div>
        <button
          className={cn(
            "text-[10px] px-2 py-0.5 rounded border transition-colors font-medium",
            gradient.enabled
              ? "border-accent bg-accent/10 text-accent"
              : "border-border text-muted-foreground hover:border-muted-foreground/50"
          )}
          onClick={() => onChange({ enabled: !gradient.enabled })}
        >
          {gradient.enabled ? "켜짐" : "꺼짐"}
        </button>
      </div>

      {gradient.enabled && (
        <div className="p-3 space-y-3">
          {/* Direction grid */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-1.5">방향</p>
            <div className="grid grid-cols-9 gap-0.5">
              {GRADIENT_DIRS.map((d) => (
                <button
                  key={d.value}
                  title={d.label}
                  className={cn(
                    "py-1 text-xs rounded border transition-colors",
                    gradient.direction === d.value
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-border hover:border-muted-foreground/50"
                  )}
                  onClick={() => onChange({ direction: d.value })}
                >
                  {d.arrow}
                </button>
              ))}
            </div>
          </div>

          {/* Color stops */}
          <div className="space-y-2">
            {(
              [
                { key: "1", colorKey: "color1" as const, opacityKey: "opacity1" as const, label: "시작" },
                { key: "2", colorKey: "color2" as const, opacityKey: "opacity2" as const, label: "끝" },
              ] as const
            ).map(({ key, colorKey, opacityKey, label }) => (
              <div key={key} className="flex items-center gap-2">
                <input
                  type="color"
                  value={gradient[colorKey]}
                  onChange={(e) => onChange({ [colorKey]: e.target.value })}
                  className="h-6 w-6 rounded cursor-pointer bg-transparent border border-border p-0.5"
                  title={`${label} 색상`}
                />
                <span className="text-[10px] text-muted-foreground w-6">{label}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={gradient[opacityKey]}
                  onChange={(e) => onChange({ [opacityKey]: parseFloat(e.target.value) })}
                  className="flex-1 h-1 accent-accent cursor-pointer"
                />
                <span className="text-[10px] font-mono w-8 text-right tabular-nums">
                  {Math.round(gradient[opacityKey] * 100)}%
                </span>
              </div>
            ))}
          </div>

          {/* Blend mode */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-1">블렌드 모드</p>
            <select
              value={gradient.blendMode}
              onChange={(e) => onChange({ blendMode: e.target.value })}
              className="w-full text-xs border border-border rounded-md px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-accent"
            >
              {BLEND_MODES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {/* Live preview bar */}
          <div
            className="h-7 rounded-md border border-border"
            style={{ background: preview }}
            title="그라데이션 미리보기"
          />
        </div>
      )}
    </div>
  );
}

function SmartReflowSection({
  html,
  onApply,
}: {
  html: string;
  onApply: (h: string) => void;
}) {
  const rawText = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, "")
    .trim();
  const charCount = rawText.length;
  const isLong = charCount > 280;
  const hasReflow = html.includes(`id="${REFLOW_TAG}"`);

  const autoFit = () => {
    let h = html.replace(
      new RegExp(`<style id="${REFLOW_TAG}">[\\s\\S]*?<\\/style>\\n?`, "g"),
      ""
    );
    const scale = isLong ? Math.max(0.7, 1 - (charCount - 280) * 0.001) : 0.88;
    const compact = `<style id="${REFLOW_TAG}">
/* smart reflow: ${charCount}chars scale=${scale.toFixed(2)} */
h1, h2, h3, h4, h5, h6 {
  font-size: calc(1em * ${scale.toFixed(3)}) !important;
  line-height: ${(1.05 + (1 - scale) * 0.3).toFixed(3)} !important;
  letter-spacing: ${(-0.02 - (1 - scale) * 0.1).toFixed(4)}em !important;
}
p, .text, .body, li, span {
  font-size: calc(1em * ${(scale + 0.05).toFixed(3)}) !important;
  line-height: ${(1.35 + (1 - scale) * 0.2).toFixed(3)} !important;
  letter-spacing: ${(-0.005).toFixed(4)}em !important;
}
</style>`;
    onApply(compact + "\n" + h);
  };

  const clearReflow = () => {
    onApply(
      html.replace(
        new RegExp(`<style id="${REFLOW_TAG}">[\\s\\S]*?<\\/style>\\n?`, "g"),
        ""
      )
    );
  };

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30">
        <div className="flex items-center gap-2">
          <Wand2 className="h-3 w-3 text-muted-foreground" />
          <span className="text-xs font-medium">스마트 리플로우</span>
        </div>
        {isLong && (
          <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-medium">
            텍스트 많음
          </span>
        )}
      </div>
      <div className="p-3 space-y-2.5">
        <p className="text-[10px] text-muted-foreground leading-relaxed">
          텍스트가 길어져 넘칠 것 같을 때 자간·행간·크기를 자동으로 압축합니다. 실제
          디자이너처럼 비율을 유지하면서 조절합니다.
        </p>
        <div className="flex items-center gap-2 text-[10px]">
          <span className="text-muted-foreground">현재 텍스트</span>
          <span
            className={cn(
              "font-mono font-medium",
              isLong ? "text-amber-600" : "text-foreground"
            )}
          >
            {charCount}자
          </span>
          {isLong && (
            <span className="text-amber-600">
              (+{charCount - 280}자 초과)
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={hasReflow ? "outline" : "default"}
            className="h-6 text-xs px-2 flex-1"
            onClick={autoFit}
          >
            <Wand2 className="h-2.5 w-2.5 mr-1" />
            {hasReflow ? "재조절" : "자동 맞춤"}
          </Button>
          {hasReflow && (
            <Button
              size="sm"
              variant="ghost"
              className="h-6 text-xs px-2"
              onClick={clearReflow}
            >
              <RotateCcw className="h-2.5 w-2.5 mr-1" />
              되돌리기
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

interface DesignTabProps {
  html: string;
  onHtmlChange: (html: string) => void;
}

export function DesignTab({ html, onHtmlChange }: DesignTabProps) {
  const [settings, setSettings] = useState<DesignSettings>(() =>
    parseSettingsFromHtml(html)
  );

  // Re-sync if html changes externally (e.g. after image replace in same session)
  useEffect(() => {
    setSettings(parseSettingsFromHtml(html));
  }, [html]);

  const apply = useCallback(
    (next: DesignSettings) => {
      setSettings(next);
      onHtmlChange(applyDesign(html, next));
    },
    [html, onHtmlChange]
  );

  const updateHeading = (u: Partial<TypoStyle>) =>
    apply({ ...settings, heading: { ...settings.heading, ...u } });

  const updateBody = (u: Partial<TypoStyle>) =>
    apply({ ...settings, body: { ...settings.body, ...u } });

  const updateGradient = (u: Partial<GradientSettings>) =>
    apply({ ...settings, gradient: { ...settings.gradient, ...u } });

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-3">
      <TypoSection
        title="제목 (H1 · H2 · H3)"
        style={settings.heading}
        defaultStyle={DEFAULT_HEADING}
        onChange={updateHeading}
      />
      <TypoSection
        title="본문 (P · 텍스트)"
        style={settings.body}
        defaultStyle={DEFAULT_BODY}
        onChange={updateBody}
      />
      <GradientSection gradient={settings.gradient} onChange={updateGradient} />
      <SmartReflowSection html={html} onApply={onHtmlChange} />
    </div>
  );
}
