"use client";

import { useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import type { TextEl } from "./TextEditor";
import { applyPosition } from "./TextEditor";

interface TextDragOverlayProps {
  elements: TextEl[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  html: string;
  onHtmlChange: (html: string) => void;
  scale: number;
  previewW: number;
  previewH: number;
}

export function TextDragOverlay({
  elements,
  selectedId,
  onSelectId,
  html,
  onHtmlChange,
  scale,
  previewW,
  previewH,
}: TextDragOverlayProps) {
  const dragRef = useRef<{
    elId: string;
    startX: number;
    startY: number;
    origTop: number;
    origLeft: number;
    styleAttr: string;
  } | null>(null);

  const onMouseDown = useCallback(
    (e: React.MouseEvent, el: TextEl) => {
      if (!el.isPositioned) return;
      e.preventDefault();
      e.stopPropagation();
      dragRef.current = {
        elId: el.id,
        startX: e.clientX,
        startY: e.clientY,
        origTop: el.top ?? 0,
        origLeft: el.left ?? 0,
        styleAttr: el.styleAttr,
      };
      onSelectId(el.id);
    },
    [onSelectId]
  );

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = (e.clientX - drag.startX) / scale;
      const dy = (e.clientY - drag.startY) / scale;
      const newTop = Math.max(0, drag.origTop + dy);
      const newLeft = Math.max(0, drag.origLeft + dx);
      let updated = applyPosition(html, drag.styleAttr, "top", newTop);
      updated = applyPosition(updated, drag.styleAttr, "left", newLeft);
      onHtmlChange(updated);
      // Update drag origin for next frame delta
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      drag.origTop = newTop;
      drag.origLeft = newLeft;
      // Sync styleAttr after change
      const m = updated.match(
        new RegExp(`style="([^"]*top:${Math.round(newTop)}px[^"]*)"`)
      );
      if (m) drag.styleAttr = m[1];
    };
    const onUp = () => { dragRef.current = null; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [html, onHtmlChange, scale]);

  const positioned = elements.filter(el => el.isPositioned && el.top !== null);

  return (
    <div
      className="absolute inset-0"
      style={{ width: previewW, height: previewH }}
      onClick={() => onSelectId(null)}
    >
      {positioned.map(el => {
        const x = el.left !== null
          ? el.left * scale
          : el.right !== null
            ? previewW - el.right * scale - (el.width ?? 0) * scale
            : 0;
        const y = (el.top ?? 0) * scale;
        const w = Math.max(el.width ? el.width * scale : 24, 20);
        const h = Math.max(el.height ? el.height * scale : 16, 12);
        const isSelected = selectedId === el.id;

        return (
          <div
            key={el.id}
            className={cn(
              "absolute cursor-move select-none",
              isSelected
                ? "ring-2 ring-accent ring-offset-0"
                : "ring-1 ring-transparent hover:ring-accent/50"
            )}
            style={{ left: x, top: y, width: w, height: h, minWidth: 20, minHeight: 12 }}
            onMouseDown={e => onMouseDown(e, el)}
            onClick={e => { e.stopPropagation(); onSelectId(el.id); }}
          >
            {/* Corner handles when selected */}
            {isSelected && (
              <>
                <div className="absolute -top-1 -left-1 w-2 h-2 bg-accent rounded-full shadow-sm" />
                <div className="absolute -top-1 -right-1 w-2 h-2 bg-accent rounded-full shadow-sm" />
                <div className="absolute -bottom-1 -left-1 w-2 h-2 bg-accent rounded-full shadow-sm" />
                <div className="absolute -bottom-1 -right-1 w-2 h-2 bg-accent rounded-full shadow-sm" />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
