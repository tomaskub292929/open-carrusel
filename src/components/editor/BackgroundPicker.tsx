"use client";

import { useState, useRef } from "react";
import { Upload, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Preset = {
  id: string;
  label: string;
  css: string;
};

const SOLID_PRESETS: Preset[] = [
  { id: "white",       label: "화이트",      css: "#ffffff" },
  { id: "offwhite",    label: "오프화이트",   css: "#f8f5f0" },
  { id: "beige",       label: "베이지",      css: "#f0e8dc" },
  { id: "lightgray",   label: "라이트그레이", css: "#f3f4f6" },
  { id: "darkgray",    label: "다크그레이",   css: "#374151" },
  { id: "charcoal",    label: "차콜",        css: "#1f2937" },
  { id: "black",       label: "블랙",        css: "#0d0d0d" },
  { id: "navy",        label: "네이비",      css: "#1e3a5f" },
  { id: "sage",        label: "세이지",      css: "#8fa87a" },
  { id: "dustyrose",   label: "더스티로즈",   css: "#c9a09a" },
  { id: "terracotta",  label: "테라코타",     css: "#c4714a" },
  { id: "burgundy",    label: "버건디",      css: "#7c3040" },
];

const GRADIENT_PRESETS: Preset[] = [
  { id: "sunset",    label: "선셋",     css: "linear-gradient(135deg,#ff6b6b 0%,#feca57 100%)" },
  { id: "ocean",     label: "오션",     css: "linear-gradient(135deg,#4facfe 0%,#00f2fe 100%)" },
  { id: "purple",    label: "퍼플",     css: "linear-gradient(135deg,#a18cd1 0%,#fbc2eb 100%)" },
  { id: "forest",    label: "포레스트",  css: "linear-gradient(135deg,#134e5e 0%,#71b280 100%)" },
  { id: "pink",      label: "핑크",     css: "linear-gradient(135deg,#f093fb 0%,#f5576c 100%)" },
  { id: "midnight",  label: "미드나잇",  css: "linear-gradient(135deg,#0c3483 0%,#a2b6df 100%)" },
  { id: "sand",      label: "샌드",     css: "linear-gradient(180deg,#e8e0d5 0%,#c4a882 100%)" },
  { id: "editorial", label: "에디토리얼", css: "linear-gradient(135deg,#1a1a2e 0%,#16213e 100%)" },
  { id: "nordic",    label: "노르딕",    css: "linear-gradient(180deg,#e8f0fe 0%,#d4e4fc 100%)" },
  { id: "blossom",   label: "블러섬",   css: "linear-gradient(135deg,#ffecd2 0%,#fcb69f 100%)" },
  { id: "mint",      label: "민트",     css: "linear-gradient(135deg,#d4fc79 0%,#96e6a1 100%)" },
  { id: "gold",      label: "골드",     css: "linear-gradient(135deg,#f6d365 0%,#fda085 100%)" },
];

// ── helpers ──────────────────────────────────────────────────────────────────

function buildStyleTag(css: string, isImage: boolean): string {
  const inner = isImage
    ? `background-image:url('${css}')!important;background-size:cover!important;background-position:center!important;`
    : `background:${css}!important;`;
  return `<style id="__oc_bg__">body>div:first-of-type{${inner}}</style>`;
}

function stripBgTag(html: string): string {
  return html.replace(/<style id="__oc_bg__">[\s\S]*?<\/style>\n?/g, "");
}

function detectActiveBg(html: string): { css: string; isImage: boolean } | null {
  const m = html.match(/<style id="__oc_bg__">body>div:first-of-type\{([^}]+)\}/);
  if (!m) return null;
  const content = m[1];
  const imgM = content.match(/background-image:url\(['"]?([^'")\s]+)['"]?\)/);
  if (imgM) return { css: imgM[1], isImage: true };
  const bgM = content.match(/background:([^!]+)!/);
  if (bgM) return { css: bgM[1].trim(), isImage: false };
  return null;
}

// ── component ─────────────────────────────────────────────────────────────────

interface BackgroundPickerProps {
  html: string;
  onHtmlChange: (html: string) => void;
  carouselId: string;
  onUploadStart?: () => void;
  onUploadEnd?: () => void;
}

export function BackgroundPicker({
  html,
  onHtmlChange,
  carouselId,
  onUploadStart,
  onUploadEnd,
}: BackgroundPickerProps) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeBg = detectActiveBg(html);

  const applyPreset = (preset: Preset) => {
    const clean = stripBgTag(html);
    onHtmlChange(buildStyleTag(preset.css, false) + "\n" + clean);
  };

  const removeBackground = () => {
    onHtmlChange(stripBgTag(html));
  };

  const uploadAndApply = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setUploading(true);
    onUploadStart?.();
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("carouselId", carouselId);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) return;
      const { url } = await res.json();
      const clean = stripBgTag(html);
      onHtmlChange(buildStyleTag(url, true) + "\n" + clean);
    } finally {
      setUploading(false);
      onUploadEnd?.();
    }
  };

  const GROUPS = [
    { label: "단색", presets: SOLID_PRESETS },
    { label: "그라데이션", presets: GRADIENT_PRESETS },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) await uploadAndApply(file);
          e.target.value = "";
        }}
      />

      {/* Preset sections */}
      {GROUPS.map(({ label, presets }) => (
        <div key={label}>
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            {label}
          </p>
          <div className="grid grid-cols-6 gap-2">
            {presets.map((preset) => {
              const isActive =
                activeBg !== null &&
                !activeBg.isImage &&
                activeBg.css === preset.css;
              return (
                <button
                  key={preset.id}
                  title={preset.label}
                  onClick={() => applyPreset(preset)}
                  className={cn(
                    "relative aspect-square rounded-lg border-2 overflow-hidden transition-all hover:scale-105 active:scale-95",
                    isActive
                      ? "border-accent ring-2 ring-accent/40 shadow-md"
                      : "border-border hover:border-muted-foreground/60 hover:shadow-sm"
                  )}
                  style={{ background: preset.css }}
                >
                  {isActive && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <Check className="h-3.5 w-3.5 text-white drop-shadow" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {/* Custom image upload */}
      <div>
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          커스텀 이미지
        </p>

        {/* Show current image if active */}
        {activeBg?.isImage && (
          <div className="relative mb-2 rounded-lg overflow-hidden border border-border h-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeBg.css}
              alt="현재 배경"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
              <span className="text-[10px] text-white font-semibold bg-black/40 px-2 py-0.5 rounded">
                현재 배경
              </span>
            </div>
            <button
              onClick={removeBackground}
              className="absolute top-1 right-1 bg-black/50 rounded-full p-0.5 text-white hover:bg-black/70"
              title="배경 제거"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <div
          className={cn(
            "h-20 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors",
            dragOver
              ? "border-accent bg-accent/10 text-accent"
              : "border-border text-muted-foreground hover:border-muted-foreground hover:bg-muted/30"
          )}
          onDragEnter={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false);
          }}
          onDrop={async (e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) await uploadAndApply(file);
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? (
            <div className="h-5 w-5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Upload className={cn("h-4 w-4", dragOver ? "opacity-100" : "opacity-40")} />
              <span className="text-[10px]">
                {dragOver ? "놓으면 배경으로 추가" : "이미지 드래그 또는 클릭"}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Remove background */}
      {activeBg !== null && !activeBg.isImage && (
        <Button
          variant="outline"
          size="sm"
          className="w-full text-xs text-muted-foreground"
          onClick={removeBackground}
        >
          배경 제거
        </Button>
      )}
    </div>
  );
}
