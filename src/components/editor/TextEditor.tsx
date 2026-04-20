"use client";

import { useState, useEffect, useCallback } from "react";
import { Type, Move } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ── constants ─────────────────────────────────────────────────────────────────

const FONT_OPTIONS = [
  "Noto Sans KR", "Noto Serif KR", "Black Han Sans", "Gowun Dodum",
  "Gowun Batang", "Jua", "Nanum Gothic", "Nanum Myeongjo",
  "Inter", "Lato", "Roboto", "Montserrat", "Raleway", "Poppins",
  "Open Sans", "Playfair Display", "Merriweather", "EB Garamond",
];

// ── types ─────────────────────────────────────────────────────────────────────

export interface TextEl {
  id: string;
  tag: string;
  styleAttr: string;
  displayText: string;
  isPositioned: boolean;
  top: number | null;
  left: number | null;
  right: number | null;
  bottom: number | null;
  width: number | null;
  height: number | null;
  fontSize: number | null;
  fontWeight: string;
  fontFamily: string;
  color: string;
  letterSpacing: string;
  hasDirectText: boolean;
  directText: string;
}

// ── helpers ───────────────────────────────────────────────────────────────────

function parsePx(v?: string): number | null {
  if (!v) return null;
  const m = v.match(/^([\d.]+)/);
  return m ? parseFloat(m[1]) : null;
}

function parseStyleStr(s: string): Record<string, string> {
  const r: Record<string, string> = {};
  s.split(";").forEach(p => {
    const i = p.indexOf(":");
    if (i < 0) return;
    const k = p.slice(0, i).trim().toLowerCase();
    const v = p.slice(i + 1).trim();
    if (k && v) r[k] = v;
  });
  return r;
}

function toHex(color: string): string {
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  if (/^#[0-9a-f]{3}$/i.test(color)) {
    return "#" + color[1] + color[1] + color[2] + color[2] + color[3] + color[3];
  }
  return "#000000";
}

export function parseTextElements(html: string): TextEl[] {
  if (typeof window === "undefined") return [];
  const doc = new DOMParser().parseFromString(
    `<div id="__r">${html}</div>`, "text/html"
  );
  const root = doc.getElementById("__r");
  if (!root) return [];

  const result: TextEl[] = [];
  let n = 0;

  const walk = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (["style", "script"].includes(tag)) return;

    const styleAttr = el.getAttribute("style") || "";
    if (!styleAttr) { Array.from(el.children).forEach(walk); return; }

    const styles = parseStyleStr(styleAttr);
    const directText = Array.from(el.childNodes)
      .filter(nd => nd.nodeType === Node.TEXT_NODE)
      .map(nd => nd.textContent?.trim() || "")
      .filter(Boolean)
      .join(" ");

    const isPositioned = styles["position"] === "absolute" &&
      (styles["top"] != null || styles["left"] != null);
    const isLeaf = el.children.length === 0;
    const hasText = directText.length > 0;

    if (isPositioned || (isLeaf && hasText)) {
      result.push({
        id: `el${n++}`,
        tag,
        styleAttr,
        displayText: (directText || el.textContent?.trim() || "").slice(0, 60),
        isPositioned,
        top: parsePx(styles["top"]),
        left: parsePx(styles["left"]),
        right: parsePx(styles["right"]),
        bottom: parsePx(styles["bottom"]),
        width: parsePx(styles["width"]),
        height: parsePx(styles["height"]),
        fontSize: parsePx(styles["font-size"]),
        fontWeight: styles["font-weight"] || "400",
        fontFamily: (styles["font-family"] || "")
          .split(",")[0].trim().replace(/['"]/g, "").trim(),
        color: toHex(styles["color"] || "#000000"),
        letterSpacing: styles["letter-spacing"] || "0px",
        hasDirectText: hasText,
        directText,
      });
    }
    Array.from(el.children).forEach(walk);
  };
  walk(root);
  return result;
}

export function applyStyleProp(
  html: string, styleAttr: string, prop: string, value: string
): string {
  const styles = parseStyleStr(styleAttr);
  styles[prop] = value;
  const newStyle = Object.entries(styles).map(([k, v]) => `${k}:${v}`).join(";");
  return html.replace(`style="${styleAttr}"`, `style="${newStyle}"`);
}

export function applyTextContent(
  html: string, styleAttr: string, tag: string, oldText: string, newText: string
): string {
  const pattern = `style="${styleAttr}">${oldText}</${tag}>`;
  const replacement = `style="${styleAttr}">${newText}</${tag}>`;
  return html.includes(pattern) ? html.replace(pattern, replacement) : html;
}

export function applyPosition(
  html: string, styleAttr: string, prop: "top" | "left" | "right" | "bottom", value: number
): string {
  return applyStyleProp(html, styleAttr, prop, `${Math.round(value)}px`);
}

// ── component ─────────────────────────────────────────────────────────────────

interface TextEditorProps {
  html: string;
  onHtmlChange: (html: string) => void;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
}

export function TextEditor({ html, onHtmlChange, selectedId, onSelectId }: TextEditorProps) {
  const [elements, setElements] = useState<TextEl[]>([]);
  const [editText, setEditText] = useState("");

  useEffect(() => { setElements(parseTextElements(html)); }, [html]);

  const selected = elements.find(e => e.id === selectedId) ?? null;

  useEffect(() => {
    if (selected?.hasDirectText) setEditText(selected.directText);
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateProp = useCallback((prop: string, value: string) => {
    if (!selected) return;
    onHtmlChange(applyStyleProp(html, selected.styleAttr, prop, value));
  }, [html, onHtmlChange, selected]);

  const commitText = useCallback(() => {
    if (!selected?.hasDirectText) return;
    onHtmlChange(applyTextContent(html, selected.styleAttr, selected.tag, selected.directText, editText));
  }, [html, onHtmlChange, selected, editText]);

  const isBold = selected
    ? (selected.fontWeight === "bold" || parseInt(selected.fontWeight) >= 700)
    : false;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* ── Element list ─────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto p-3 space-y-0.5">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          텍스트 요소 ({elements.length})
        </p>
        {elements.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-8">
            텍스트 요소가 없습니다
          </p>
        )}
        {elements.map(el => (
          <button
            key={el.id}
            className={cn(
              "w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center gap-2 transition-colors",
              selectedId === el.id
                ? "bg-accent/15 text-accent ring-1 ring-accent/30"
                : "hover:bg-muted text-muted-foreground hover:text-foreground"
            )}
            onClick={() => onSelectId(selectedId === el.id ? null : el.id)}
          >
            <Type className="h-3 w-3 shrink-0 opacity-50" />
            <span className="truncate flex-1 min-w-0">{el.displayText || "(비어있음)"}</span>
            {el.isPositioned && <Move className="h-2.5 w-2.5 shrink-0 opacity-40" />}
            {el.fontSize != null && (
              <span className="text-[9px] tabular-nums opacity-50 shrink-0">{el.fontSize}px</span>
            )}
          </button>
        ))}
      </div>

      {/* ── Property panel ──────────────────────────────────── */}
      {selected && (
        <div className="border-t border-border bg-muted/10 p-3 space-y-3 shrink-0">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            속성
          </p>

          {/* Text content */}
          {selected.hasDirectText && (
            <div>
              <label className="text-[10px] text-muted-foreground block mb-1">텍스트</label>
              <textarea
                className="w-full text-xs p-2 rounded border border-border bg-background resize-none focus:outline-none focus:ring-1 focus:ring-accent leading-relaxed"
                rows={2}
                value={editText}
                onChange={e => setEditText(e.target.value)}
                onBlur={commitText}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); commitText(); } }}
              />
            </div>
          )}

          {/* Font family + size */}
          <div className="flex gap-2">
            <div className="flex-1 min-w-0">
              <label className="text-[10px] text-muted-foreground block mb-1">글꼴</label>
              <select
                className="w-full text-xs px-2 py-1.5 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-accent truncate"
                value={selected.fontFamily}
                onChange={e => updateProp("font-family", `'${e.target.value}',sans-serif`)}
              >
                <option value="">기본</option>
                {FONT_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div className="w-20 shrink-0">
              <label className="text-[10px] text-muted-foreground block mb-1">크기 (px)</label>
              <input
                type="number"
                className="w-full text-xs px-2 py-1.5 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-accent"
                value={selected.fontSize ?? ""}
                min={4}
                max={500}
                onChange={e => updateProp("font-size", `${e.target.value}px`)}
              />
            </div>
          </div>

          {/* Color + Bold + Letter spacing */}
          <div className="flex gap-2 items-start">
            <div>
              <label className="text-[10px] text-muted-foreground block mb-1">색상</label>
              <input
                type="color"
                className="h-8 w-12 rounded border border-border bg-background cursor-pointer p-0.5"
                value={selected.color.startsWith("#") && selected.color.length >= 6 ? selected.color.slice(0, 7) : "#000000"}
                onChange={e => updateProp("color", e.target.value)}
              />
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground block mb-1">굵기</label>
              <Button
                variant={isBold ? "default" : "outline"}
                size="sm"
                className="h-8 w-8 p-0 font-black text-sm"
                onClick={() => updateProp("font-weight", isBold ? "400" : "900")}
                title={isBold ? "보통 두께로" : "굵게"}
              >
                B
              </Button>
            </div>
            <div className="flex-1">
              <label className="text-[10px] text-muted-foreground block mb-1">자간 (px)</label>
              <input
                type="number"
                className="w-full text-xs px-2 py-1.5 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-accent"
                value={parsePx(selected.letterSpacing) ?? 0}
                step={0.5}
                min={-20}
                max={50}
                onChange={e => updateProp("letter-spacing", `${e.target.value}px`)}
              />
            </div>
          </div>

          {/* Position (X/Y) for absolutely positioned elements */}
          {selected.isPositioned && (
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="text-[10px] text-muted-foreground block mb-1">X (left, px)</label>
                <input
                  type="number"
                  className="w-full text-xs px-2 py-1.5 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-accent"
                  value={selected.left ?? ""}
                  onChange={e => updateProp("left", `${e.target.value}px`)}
                />
              </div>
              <div className="flex-1">
                <label className="text-[10px] text-muted-foreground block mb-1">Y (top, px)</label>
                <input
                  type="number"
                  className="w-full text-xs px-2 py-1.5 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-accent"
                  value={selected.top ?? ""}
                  onChange={e => updateProp("top", `${e.target.value}px`)}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
