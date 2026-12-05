"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { ComicChat } from "./ComicChat";

export function ComicChatBubble() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <aside className="fixed right-3 bottom-[max(.75rem,env(safe-area-inset-bottom))] z-50 flex flex-col items-end gap-2 sm:right-6 sm:bottom-6">
      <div id="home-comic-chat" ref={panel} hidden={!open} tabIndex={-1}
        role="dialog" aria-label="Tìm truyện quên tên"
        className="w-[min(26rem,calc(100vw-1.5rem))] rounded-2xl shadow-2xl outline-none">
        <ComicChat compact />
      </div>
      <button type="button" ref={trigger} aria-expanded={open} aria-controls="home-comic-chat"
        aria-label={open ? "Đóng chat tìm truyện" : "Mở chat tìm truyện"}
        onClick={() => setOpen(!open)}
        className="grid size-13 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2">
        {open ? <X aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}
      </button>
    </aside>
  );
}
