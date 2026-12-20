"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { ComicChat } from "./ComicChat";

export function ComicChatBubble() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const closeChat = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }, []);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeChat();
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [closeChat, open]);

  return (
    <aside className="fixed right-3 bottom-[max(.75rem,env(safe-area-inset-bottom))] z-60 sm:right-8 sm:bottom-8">
      <div
        id="home-comic-chat"
        ref={panel}
        hidden={!open}
        tabIndex={-1}
        role="dialog"
        aria-label="Trợ lý tìm truyện"
        className="w-[min(29rem,calc(100vw-1.5rem))] rounded-2xl shadow-[0_18px_54px_-16px_rgba(47,16,28,.36)] outline-none"
      >
        <ComicChat onClose={closeChat} />
      </div>
      <div hidden={open}>
        <button
          type="button"
          ref={trigger}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls="home-comic-chat"
          aria-label="Mở chat tìm truyện"
          title="Mở chat tìm truyện"
          onClick={() => setOpen(true)}
          className="grid size-14 place-items-center rounded-full bg-[#922044] text-white shadow-lg shadow-rose-950/25 transition-colors hover:bg-[#771735] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <MessageCircle className="size-6" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
