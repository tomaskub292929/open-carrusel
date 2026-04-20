"use client";

import { useState, useRef, useEffect } from "react";
import {
  X,
  Upload,
  Image as ImageIcon,
  Code2,
  Palette,
  Layers,
  Type,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SlideRenderer } from "./SlideRenderer";
import { DesignTab } from "./DesignTab";
import { BackgroundPicker } from "./BackgroundPicker";
import { TextEditor, parseTextElements } from "./TextEditor";
import { TextDragOverlay } from "./TextDragOverlay";
import type { Slide, AspectRatio } from "@/types/carousel";
import { DIMENSIONS } from "@/types/carousel";
import { cn } from "@/lib/utils";

interface SlideEditPanelProps {
  slide: Slide;
  slideIndex: number;
  totalSlides: number;
  carouselId: string;
  aspectRatio: AspectRatio;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  onNavigate: (index: number) => void;
}

type Tab = "content" | "design" | "background" | "images" | "text";

interface ExtractedImage {
  url: string;
  kind: "img" | "bg";
}

function extractImages(html: string): ExtractedImage[] {
  const seen = new Set<string>();
  const results: ExtractedImage[] = [];

  const imgRe = /<img[^>]+src=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = imgRe.exec(html)) !== null) {
    if (!seen.has(m[1])) {
      seen.add(m[1]);
      results.push({ url: m[1], kind: "img" });
    }
  }

  const bgRe = /background-image\s*:\s*url\(["']?([^"')]+)["']?\)/gi;
  while ((m = bgRe.exec(html)) !== null) {
    if (!seen.has(m[1])) {
      seen.add(m[1]);
      results.push({ url: m[1], kind: "bg" });
    }
  }

  return results;
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function swapUrl(html: string, oldUrl: string, newUrl: string): string {
  html = html.replace(
    new RegExp(`(<img[^>]+src=["'])${escapeRe(oldUrl)}(["'])`, "gi"),
    `$1${newUrl}$2`
  );
  html = html.replace(
    new RegExp(
      `(background-image\\s*:\\s*url\\(["']?)${escapeRe(oldUrl)}(["']?\\))`,
      "gi"
    ),
    `$1${newUrl}$2`
  );
  return html;
}

export function SlideEditPanel({
  slide,
  slideIndex,
  totalSlides,
  carouselId,
  aspectRatio,
  open,
  onClose,
  onSaved,
  onNavigate,
}: SlideEditPanelProps) {
  const [activeTab, setActiveTab] = useState<Tab>("content");
  const [htmlContent, setHtmlContent] = useState(slide.html);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [dragOverEmpty, setDragOverEmpty] = useState(false);
  const [injectingBg, setInjectingBg] = useState(false);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingIdx = useRef<number | null>(null);

  useEffect(() => {
    setHtmlContent(slide.html);
  }, [slide.html]);

  const images = extractImages(slide.html);
  const { width: slideW, height: slideH } = DIMENSIONS[aspectRatio];
  const previewW = 192; // w-48 inside p-4 on w-56 container
  const previewH = Math.round(previewW * (slideH / slideW));

  const saveContent = async () => {
    setIsSaving(true);
    try {
      const res = await fetch(
        `/api/carousels/${carouselId}/slides/${slide.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ html: htmlContent }),
        }
      );
      if (res.ok) {
        onSaved();
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const replaceImage = async (file: File, idx: number) => {
    const img = images[idx];
    if (!img) return;
    setUploadingIdx(idx);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("carouselId", carouselId);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
      if (!uploadRes.ok) return;
      const { url } = await uploadRes.json();
      const newHtml = swapUrl(slide.html, img.url, url);
      const saveRes = await fetch(
        `/api/carousels/${carouselId}/slides/${slide.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ html: newHtml }),
        }
      );
      if (saveRes.ok) onSaved();
    } finally {
      setUploadingIdx(null);
    }
  };

  const injectBackgroundImage = async (file: File) => {
    setInjectingBg(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("carouselId", carouselId);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
      if (!uploadRes.ok) return;
      const { url } = await uploadRes.json();

      const bgCss = `background-image:url('${url}');background-size:cover;background-position:center;`;

      // Find the FIRST <div in the HTML (regardless of preceding <style> tags)
      // and inject/replace background properties in its style attribute.
      let newHtml = slide.html;

      if (/<div[^>]+style="/.test(newHtml)) {
        // First <div that already has a style attribute — update it
        newHtml = newHtml.replace(
          /(<div[^>]+style=")([^"]*)"/,
          (_, open, existing) => {
            const stripped = existing
              .replace(/background-image\s*:[^;]+;?\s*/gi, "")
              .replace(/background-size\s*:[^;]+;?\s*/gi, "")
              .replace(/background-position\s*:[^;]+;?\s*/gi, "");
            return `${open}${stripped};${bgCss}"`;
          }
        );
      } else if (/<div[\s>]/.test(newHtml)) {
        // First <div has no style attribute — add one
        newHtml = newHtml.replace(/<div([\s>])/, `<div style="${bgCss}"$1`);
      } else {
        // No div at all — prepend a full-bleed background div
        newHtml = `<div style="position:absolute;inset:0;${bgCss}z-index:0;"></div>\n${newHtml}`;
      }

      const saveRes = await fetch(
        `/api/carousels/${carouselId}/slides/${slide.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ html: newHtml }),
        }
      );
      if (saveRes.ok) onSaved();
    } finally {
      setInjectingBg(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-background rounded-xl shadow-2xl w-[900px] max-h-[88vh] flex flex-col overflow-hidden border border-border">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-sm">슬라이드 편집</span>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                disabled={slideIndex === 0}
                onClick={() => onNavigate(slideIndex - 1)}
                aria-label="Previous slide"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="text-xs text-muted-foreground font-mono w-14 text-center">
                {slideIndex + 1} / {totalSlides}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                disabled={slideIndex === totalSlides - 1}
                onClick={() => onNavigate(slideIndex + 1)}
                aria-label="Next slide"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onClose}
            aria-label="Close panel"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border shrink-0">
          {(
            [
              { id: "content",    icon: Code2,      label: "원고 / HTML" },
              { id: "text",       icon: Type,       label: "텍스트" },
              { id: "design",     icon: Palette,    label: "디자인" },
              { id: "background", icon: Layers,     label: "배경" },
              { id: "images",     icon: ImageIcon,  label: "이미지 교체" },
            ] as const
          ).map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              className={cn(
                "px-5 py-2.5 text-sm font-medium flex items-center gap-2 border-b-2 -mb-px transition-colors",
                activeTab === id
                  ? "border-accent text-accent"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
              onClick={() => setActiveTab(id)}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              {id === "images" && images.length > 0 && (
                <span className="bg-muted text-muted-foreground text-[10px] px-1.5 py-0.5 rounded-full">
                  {images.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex flex-1 min-h-0">
          {/* Live preview */}
          <div className="w-56 shrink-0 border-r border-border flex flex-col items-center justify-center p-4 bg-muted/20 gap-3">
            <div
              className="relative rounded-lg overflow-hidden shadow-md ring-1 ring-border"
              style={{ width: previewW, height: previewH }}
            >
              <SlideRenderer
                html={activeTab === "images" ? slide.html : htmlContent}
                aspectRatio={aspectRatio}
                className="w-full h-full"
              />
              {activeTab === "text" && (
                <TextDragOverlay
                  elements={parseTextElements(htmlContent)}
                  selectedId={selectedTextId}
                  onSelectId={setSelectedTextId}
                  html={htmlContent}
                  onHtmlChange={setHtmlContent}
                  scale={previewW / slideW}
                  previewW={previewW}
                  previewH={previewH}
                />
              )}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {activeTab === "text" ? "클릭/드래그로 이동" : "라이브 미리보기"}
            </p>
          </div>

          {/* Tab content */}
          <div className="flex-1 flex flex-col min-h-0">
            {activeTab === "text" && (
              <div className="flex-1 flex flex-col min-h-0">
                <TextEditor
                  html={htmlContent}
                  onHtmlChange={setHtmlContent}
                  selectedId={selectedTextId}
                  onSelectId={setSelectedTextId}
                />
                <div className="shrink-0 flex justify-end gap-2 px-4 py-3 border-t border-border">
                  <Button variant="outline" size="sm" onClick={onClose}>취소</Button>
                  <Button size="sm" onClick={saveContent} disabled={isSaving}>
                    {isSaving ? "저장 중…" : "저장"}
                  </Button>
                </div>
              </div>
            )}

            {activeTab === "content" && (
              <div className="flex-1 flex flex-col p-4 gap-3 min-h-0">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  슬라이드 HTML을 직접 수정하거나 원고를 붙여넣으세요.{" "}
                  <code className="bg-muted px-1 py-0.5 rounded text-[10px]">
                    &lt;html&gt;
                  </code>{" "}
                  없이 body 내용만 입력하면 됩니다.
                </p>
                <textarea
                  className="flex-1 font-mono text-xs p-3 rounded-lg border border-border bg-muted/30 resize-none focus:outline-none focus:ring-1 focus:ring-accent leading-relaxed"
                  value={htmlContent}
                  onChange={(e) => setHtmlContent(e.target.value)}
                  spellCheck={false}
                  placeholder="<div style='...'>슬라이드 내용</div>"
                />
                <div className="flex justify-end gap-2 shrink-0">
                  <Button variant="outline" size="sm" onClick={onClose}>
                    취소
                  </Button>
                  <Button size="sm" onClick={saveContent} disabled={isSaving}>
                    {isSaving ? "저장 중…" : "저장"}
                  </Button>
                </div>
              </div>
            )}

            {activeTab === "design" && (
              <div className="flex-1 flex flex-col min-h-0">
                <DesignTab
                  html={htmlContent}
                  onHtmlChange={(h) => setHtmlContent(h)}
                />
                <div className="shrink-0 flex justify-end gap-2 px-4 py-3 border-t border-border">
                  <Button variant="outline" size="sm" onClick={onClose}>취소</Button>
                  <Button size="sm" onClick={saveContent} disabled={isSaving}>
                    {isSaving ? "저장 중…" : "저장"}
                  </Button>
                </div>
              </div>
            )}

            {activeTab === "background" && (
              <div className="flex-1 flex flex-col min-h-0">
                <BackgroundPicker
                  html={htmlContent}
                  onHtmlChange={setHtmlContent}
                  carouselId={carouselId}
                />
                <div className="shrink-0 flex justify-end gap-2 px-4 py-3 border-t border-border">
                  <Button variant="outline" size="sm" onClick={onClose}>취소</Button>
                  <Button size="sm" onClick={saveContent} disabled={isSaving}>
                    {isSaving ? "저장 중…" : "저장"}
                  </Button>
                </div>
              </div>
            )}

            {activeTab === "images" && (
              <div className="flex-1 overflow-y-auto p-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (pendingIdx.current !== null) {
                      await replaceImage(file, pendingIdx.current);
                    } else {
                      await injectBackgroundImage(file);
                    }
                    e.target.value = "";
                    pendingIdx.current = null;
                  }}
                />
                {images.length === 0 ? (
                  <div
                    className={cn(
                      "h-full min-h-[200px] flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed transition-colors cursor-pointer",
                      dragOverEmpty
                        ? "border-accent bg-accent/10 text-accent"
                        : "border-border text-muted-foreground hover:border-muted-foreground hover:bg-muted/30"
                    )}
                    onDragEnter={(e) => { e.preventDefault(); setDragOverEmpty(true); }}
                    onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverEmpty(false);
                    }}
                    onDrop={async (e) => {
                      e.preventDefault();
                      setDragOverEmpty(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file && file.type.startsWith("image/")) await injectBackgroundImage(file);
                    }}
                    onClick={() => {
                      pendingIdx.current = null;
                      fileInputRef.current?.click();
                    }}
                  >
                    {injectingBg ? (
                      <div className="h-8 w-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Upload className={cn("h-10 w-10", dragOverEmpty ? "opacity-100" : "opacity-30")} />
                        <p className="text-sm font-medium">
                          {dragOverEmpty ? "놓으면 배경으로 추가됩니다" : "이미지를 여기에 드래그하세요"}
                        </p>
                        <p className="text-xs opacity-60">PNG · JPG · WebP</p>
                      </>
                    )}
                  </div>
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground mb-3">
                      이미지를 드래그해서 놓거나 교체 버튼을 클릭하세요.
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {images.map((img, idx) => (
                        <div
                          key={idx}
                          className="border border-border rounded-lg overflow-hidden bg-muted/30"
                          onDragEnter={(e) => {
                            e.preventDefault();
                            setDragOverIdx(idx);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "copy";
                          }}
                          onDragLeave={(e) => {
                            // Only clear when leaving the card entirely, not when moving between children
                            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                              setDragOverIdx(null);
                            }
                          }}
                          onDrop={async (e) => {
                            e.preventDefault();
                            setDragOverIdx(null);
                            const file = e.dataTransfer.files?.[0];
                            if (file && file.type.startsWith("image/")) {
                              await replaceImage(file, idx);
                            }
                          }}
                        >
                          <div
                            className={cn(
                              "aspect-square bg-[repeating-conic-gradient(#e5e7eb_0%_25%,transparent_0%_50%)] bg-[length:16px_16px] flex items-center justify-center overflow-hidden relative transition-all",
                              dragOverIdx === idx && "ring-2 ring-inset ring-accent bg-accent/10"
                            )}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={img.url}
                              alt={`Image ${idx + 1}`}
                              className="max-w-full max-h-full object-contain"
                            />
                            {dragOverIdx === idx && (
                              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-accent/20 backdrop-blur-[2px]">
                                <Upload className="h-5 w-5 text-accent" />
                                <span className="text-[10px] text-accent font-semibold">여기에 놓기</span>
                              </div>
                            )}
                            {uploadingIdx === idx && (
                              <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                                <div className="h-5 w-5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                              </div>
                            )}
                          </div>
                          <div className="p-2 flex items-center justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-[10px] text-muted-foreground truncate">
                                {img.url.split("/").pop()}
                              </p>
                              <p className="text-[9px] text-muted-foreground/60 uppercase">
                                {img.kind === "bg" ? "배경 이미지" : "이미지"}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6 text-xs px-2 shrink-0"
                              disabled={uploadingIdx === idx}
                              onClick={() => {
                                pendingIdx.current = idx;
                                fileInputRef.current?.click();
                              }}
                            >
                              {uploadingIdx === idx ? (
                                <div className="h-3 w-3 border border-current border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <>
                                  <Upload className="h-2.5 w-2.5 mr-1" />
                                  교체
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
