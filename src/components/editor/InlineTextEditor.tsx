"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Check, X, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { parseTextElements, applyTextContent, applyStyleProp } from "./TextEditor";
import type { TextEl } from "./TextEditor";
import type { Slide } from "@/types/carousel";

// ── helpers ───────────────────────────────────────────────────────────────────

const FONT_OPTIONS = [
  "Noto Sans KR", "Noto Serif KR", "Black Han Sans", "Gowun Dodum",
  "Jua", "Nanum Gothic", "Inter", "Lato", "Roboto", "Montserrat",
  "Poppins", "Playfair Display",
];

// ── component ─────────────────────────────────────────────────────────────────

interface InlineTextEditorProps {
  slide: Slide;
  carouselId: string;
  scale: number;
  onSaved: () => void;
}

interface PopupPos { x: number; y: number }

export function InlineTextEditor({
  slide,
  carouselId,
  scale,
  onSaved,
}: InlineTextEditorProps) {
  const [elements, setElements] = useState<TextEl[]>([]);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [selected, setSelected] = useState<TextEl | null>(null);
  const [editText, setEditText] = useState("");
  const [popupPos, setPopupPos] = useState<PopupPos>({ x: 0, y: 0 });
  const [showPopup, setShowPopup] = useState(false);
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setElements(parseTextElements(slide.html)); }, [slide.html]);

  const closePopup = useCallback(() => {
    setShowPopup(false);
    setSelected(null);
    setHoverId(null);
  }, []);

  const save = useCallback(async (html: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/carousels/${carouselId}/slides/${slide.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html }),
      });
      if (res.ok) { onSaved(); closePopup(); }
    } finally {
      setSaving(false);
    }
  }, [carouselId, slide.id, onSaved, closePopup]);

  const commitText = useCallback(async () => {
    if (!selected?.hasDirectText) return;
    const newHtml = applyTextContent(
      slide.html, selected.styleAttr, selected.tag,
      selected.directText, editText.trim() || selected.directText
    );
    await save(newHtml);
  }, [selected, slide.html, editText, save]);

  const handleClick = useCallback((e: React.MouseEvent, el: TextEl) => {
    if (!el.hasDirectText) return;
    e.stopPropagation();
    setSelected(el);
    setEditText(el.directText);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    // Position popup below the element (or above if near bottom of viewport)
    const popY = rect.bottom + 8 + window.scrollY;
    const clampedY = popY + 280 > window.innerHeight
      ? rect.top - 280 + window.scrollY
      : popY;
    setPopupPos({
      x: Math.max(8, Math.min(rect.left, window.innerWidth - 328)),
      y: Math.max(8, clampedY),
    });
    setShowPopup(true);
    setTimeout(() => {
      textareaRef.current?.focus();
      textareaRef.current?.select();
    }, 30);
  }, []);

  // Close popup on outside click
  useEffect(() => {
    if (!showPopup) return;
    const onDown = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        closePopup();
      }
    };
    document.addEventListener("mousedown", onDown, true);
    return () => document.removeEventListener("mousedown", onDown, true);
  }, [showPopup, closePopup]);

  const editableEls = elements.filter(el => el.isPositioned && el.hasDirectText && el.top !== null);

  return (
    <>
      {/* Hit targets over positioned text elements */}
      {editableEls.map(el => {
        const x = (el.left ?? 0) * scale;
        const y = (el.top ?? 0) * scale;
        const w = Math.max(el.width ? el.width * scale : 200 * scale, 24);
        const h = Math.max(el.height ? el.height * scale : 40 * scale, 16);
        const isActive = selected?.id === el.id;
        const isHovered = hoverId === el.id;

        return (
          <div
            key={el.id}
            title="클릭해서 편집"
            className={cn(
              "absolute cursor-text transition-all",
              isActive
                ? "ring-2 ring-accent shadow-[0_0_0_2px_rgba(255,255,255,0.4)]"
                : isHovered
                  ? "ring-2 ring-accent/50 bg-accent/5"
                  : "ring-1 ring-transparent hover:ring-accent/40 hover:bg-white/10"
            )}
            style={{ left: x, top: y, width: w, height: h }}
            onMouseEnter={() => setHoverId(el.id)}
            onMouseLeave={() => setHoverId(null)}
            onClick={e => handleClick(e, el)}
          >
            {isHovered && !isActive && (
              <div className="absolute -top-5 left-0 flex items-center gap-0.5 bg-accent text-white text-[9px] px-1.5 py-0.5 rounded-t-sm whitespace-nowrap pointer-events-none">
                <Pencil className="h-2 w-2" />
                편집
              </div>
            )}
          </div>
        );
      })}

      {/* Floating popup via Portal */}
      {showPopup && selected && typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popupRef}
            className="fixed z-[9999] bg-background border border-border rounded-xl shadow-2xl p-4 w-80"
            style={{ left: popupPos.x, top: popupPos.y }}
            onMouseDown={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <Pencil className="h-3.5 w-3.5 text-accent" />
                <span className="text-xs font-semibold text-foreground">텍스트 편집</span>
              </div>
              <button
                onClick={closePopup}
                className="text-muted-foreground hover:text-foreground p-0.5 rounded"
                aria-label="닫기"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Text textarea */}
            <textarea
              ref={textareaRef}
              className="w-full text-sm p-2.5 rounded-lg border border-border bg-muted/40 resize-none focus:outline-none focus:ring-1 focus:ring-accent mb-3 leading-relaxed"
              rows={3}
              value={editText}
              onChange={e => setEditText(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); commitText(); }
                if (e.key === "Escape") closePopup();
              }}
            />

            {/* Quick style controls */}
            <div className="flex gap-2 items-center mb-3">
              <div className="flex-1">
                <select
                  className="w-full text-xs px-2 py-1.5 rounded border border-border bg-background focus:outline-none"
                  value={selected.fontFamily}
                  onChange={e => {
                    const newHtml = applyStyleProp(
                      slide.html, selected.styleAttr,
                      "font-family", `'${e.target.value}',sans-serif`
                    );
                    onSaved(); // optimistic — will refresh
                    fetch(`/api/carousels/${carouselId}/slides/${slide.id}`, {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ html: newHtml }),
                    }).then(() => onSaved());
                  }}
                >
                  <option value="">글꼴 선택</option>
                  {FONT_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div className="w-16 shrink-0">
                <input
                  type="number"
                  className="w-full text-xs px-2 py-1.5 rounded border border-border bg-background focus:outline-none text-center"
                  placeholder="크기"
                  defaultValue={selected.fontSize ?? ""}
                  min={4}
                  max={500}
                  onBlur={e => {
                    const v = e.target.value;
                    if (!v) return;
                    const newHtml = applyStyleProp(slide.html, selected.styleAttr, "font-size", `${v}px`);
                    fetch(`/api/carousels/${carouselId}/slides/${slide.id}`, {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ html: newHtml }),
                    }).then(() => onSaved());
                  }}
                />
              </div>
              <input
                type="color"
                className="h-8 w-9 shrink-0 rounded border border-border bg-background cursor-pointer p-0.5"
                defaultValue={
                  selected.color.startsWith("#") && selected.color.length >= 6
                    ? selected.color.slice(0, 7)
                    : "#000000"
                }
                onBlur={e => {
                  const newHtml = applyStyleProp(slide.html, selected.styleAttr, "color", e.target.value);
                  fetch(`/api/carousels/${carouselId}/slides/${slide.id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ html: newHtml }),
                  }).then(() => onSaved());
                }}
              />
            </div>

            {/* Action buttons */}
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" className="h-8 text-xs" onClick={closePopup}>
                취소
              </Button>
              <Button size="sm" className="h-8 text-xs gap-1" disabled={saving} onClick={commitText}>
                {saving ? (
                  <div className="h-3 w-3 border border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Check className="h-3 w-3" />
                )}
                저장
              </Button>
            </div>
          </div>,
          document.body
        )
      }
    </>
  );
}
