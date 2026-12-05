"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { BookOpen, Bot, Send, Trash2, X } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { clientApiPost } from "@/shared/api/client-api";

const replySchema = z.object({
  reply: z.string(),
  candidates: z.array(
    z.object({
      name: z.string(),
      slug: z.string(),
      author: z.string(),
      status: z.enum(["ONGOING", "COMPLETED", "HIATUS", "CANCELLED"]),
      thumbnail: z.string().nullable(),
      description: z.string().nullable(),
    }),
  ),
});

type ChatReply = z.infer<typeof replySchema>;

type Exchange = {
  id: number;
  clue: string;
  answer: ChatReply;
};

const statusLabels = { ONGOING: "Đang ra", COMPLETED: "Hoàn thành", HIATUS: "Tạm dừng", CANCELLED: "Đã hủy" };

const starterPrompts = [
  "Gợi ý truyện đang hot",
  "Tìm truyện hành động đã hoàn thành",
  "Có truyện nào mới cập nhật?",
];
const inputLimit = 600;
const headerAction = "size-10 shrink-0 rounded-lg text-white hover:bg-white/15 hover:text-white focus-visible:ring-white";

export function ComicChat({ onClose }: { onClose?: () => void }) {
  const inputId = useId();
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [excludedSlugs, setExcludedSlugs] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [pendingClue, setPendingClue] = useState<string | null>(null);
  const [error, setError] = useState("");
  const scrollArea = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const nextExchangeId = useRef(0);
  const empty = exchanges.length === 0 && !pendingClue && !error;
  const Title = onClose ? "h2" : "h1";

  useEffect(() => {
    const area = scrollArea.current;
    if (area) area.scrollTop = area.scrollHeight;
  }, [exchanges, pendingClue, error]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft.trim());
  }

  async function sendMessage(clue: string) {
    if (!clue || pendingClue) return;

    setDraft(clue);
    setPendingClue(clue);
    setError("");
    const turns = exchanges.slice(-4).flatMap(({ clue, answer }) => [
      { role: "user", content: clue },
      { role: "assistant", content: [...answer.candidates.map((comic, i) => `${i + 1}. ${comic.name.slice(0, 70)}`), answer.reply].join("\n").slice(0, inputLimit) },
    ]);

    try {
      const answer = await clientApiPost("/comic-chat/messages", replySchema, {
        excludedSlugs,
        turns: [...turns, { role: "user", content: clue }],
      });
      const exchange = { id: nextExchangeId.current++, clue, answer };
      setExchanges((previous) => [...previous, exchange]);
      setDraft("");
    } catch (error) {
      setError(
        error instanceof Error && /^Trợ lý/.test(error.message)
          ? error.message
          : "Tạm thời chưa gửi được tin nhắn. Bạn có thể thử lại sau.",
      );
    } finally {
      setPendingClue(null);
      input.current?.focus();
    }
  }

  function resetChat() {
    setExchanges([]);
    setExcludedSlugs([]);
    setDraft("");
    setError("");
    input.current?.focus();
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <section className={`mx-auto flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground ${onClose ? "h-[min(42rem,calc(100dvh-1.5rem-env(safe-area-inset-bottom)))] sm:h-[min(42rem,calc(100dvh-4rem))]" : ""}`}>
      <header className="flex shrink-0 items-center gap-3 bg-linear-to-r from-[#761733] to-[#a3294a] px-4 py-3.5 text-white">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15">
          <Bot aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <Title className="text-base leading-tight font-semibold">Trợ lý tìm truyện</Title>
          <p className="mt-0.5 text-xs text-rose-100">Tìm và khám phá truyện</p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Xóa hội thoại"
            title="Xóa hội thoại"
            className={headerAction}
            onClick={resetChat}
            disabled={Boolean(pendingClue) || (empty && !draft)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Đóng chat"
              title="Đóng chat"
              className={headerAction}
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      </header>

      <div
        ref={scrollArea}
        role="log"
        aria-label="Cuộc trò chuyện tìm truyện"
        className={`space-y-5 overflow-y-auto overscroll-contain bg-muted/25 px-4 py-5 sm:px-5 ${onClose ? "min-h-0 flex-1" : "h-[min(57vh,40rem)] min-h-64"}`}
      >
        {empty && (
          <div className="mx-auto max-w-xs pt-7 text-center sm:pt-10">
            <span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200">
              <Bot aria-hidden="true" className="size-7" />
            </span>
            <p className="font-semibold">Hôm nay bạn muốn đọc gì?</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Kể mình nghe về một truyện bạn quên tên, hoặc chọn điều bạn muốn khám phá.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {starterPrompts.map((prompt) => (
                <button key={prompt} type="button" disabled={Boolean(draft)}
                  className="rounded-full border bg-card px-3 py-2 text-sm transition-colors hover:border-primary hover:text-primary disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                  onClick={() => void sendMessage(prompt)}>
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {exchanges.map(({ id, clue, answer }) => (
          <div key={id} className="space-y-3">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[#922044] px-3.5 py-2.5 text-sm break-words whitespace-pre-wrap text-white">
              <span className="sr-only">Bạn. </span>{clue}
            </p>
            <div className="max-w-xl space-y-3">
              <p className="w-fit rounded-2xl rounded-tl-sm border bg-card px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap">
                <span className="sr-only">Trợ lý. </span>{answer.reply}
              </p>
              {answer.candidates.length > 0 && (
                <ul className="space-y-2">
                  {answer.candidates.map((comic) => (
                    <li key={comic.slug}>
                      <Link
                        href={`/truyen/${encodeURIComponent(comic.slug)}`}
                        prefetch={false}
                        className="flex gap-3 rounded-xl border bg-card p-2 transition-colors hover:border-primary/40"
                      >
                        {comic.thumbnail ? (
                          <img src={comic.thumbnail} alt="" loading="lazy" className="h-16 w-12 rounded object-cover" />
                        ) : (
                          <span className="grid h-16 w-12 shrink-0 place-items-center rounded bg-muted">
                            <BookOpen aria-hidden="true" className="size-4" />
                          </span>
                        )}
                        <span className="min-w-0 self-center">
                          <span className="block text-sm font-semibold">{comic.name}</span>
                          <span className="block text-xs text-muted-foreground">{comic.author} · {statusLabels[comic.status]}</span>
                          {comic.description && (
                            <span className="line-clamp-2 text-sm text-muted-foreground">{comic.description}</span>
                          )}
                        </span>
                      </Link>
                      <button type="button" disabled={Boolean(pendingClue) || excludedSlugs.includes(comic.slug)}
                        className="my-1 px-2 text-xs text-muted-foreground underline disabled:no-underline"
                        onClick={() => {
                          setExcludedSlugs(previous => [...previous.slice(-49), comic.slug]);
                          input.current?.focus();
                        }}>
                        {excludedSlugs.includes(comic.slug) ? "Đã loại khỏi lượt tìm tiếp" : "Không phải truyện này"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}

        {pendingClue && (
          <div className="space-y-3">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[#922044] px-3.5 py-2.5 text-sm break-words whitespace-pre-wrap text-white">
              {pendingClue}
            </p>
            <p role="status" className="text-sm text-muted-foreground">Đang tìm truyện…</p>
          </div>
        )}

        {error && (
          <div className="rounded-xl border bg-card p-3 text-sm">
            <p role="alert" className="text-destructive">{error}</p>
            <Link href="/tim-kiem" className="mt-2 inline-block font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground">
              Tìm truyện theo tên
            </Link>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="shrink-0 space-y-2 border-t bg-card p-3">
        <div className="flex items-end gap-2">
          <label htmlFor={inputId} className="sr-only">Manh mối về truyện</label>
          <textarea
            ref={input}
            id={inputId}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleInputKeyDown}
            maxLength={inputLimit}
            readOnly={Boolean(pendingClue)}
            placeholder="Hỏi về truyện bạn muốn đọc…"
            rows={1}
            className="field-sizing-content min-h-11 max-h-28 min-w-0 flex-1 resize-none rounded-lg border bg-background px-3 py-2.5 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring sm:text-sm"
          />
          <Button type="submit" size="icon" aria-label="Gửi manh mối" disabled={!draft.trim() || Boolean(pendingClue)} className="size-11 shrink-0 rounded-lg bg-[#922044] text-white hover:bg-[#771735]">
            <Send aria-hidden="true" />
          </Button>
        </div>
        {!onClose && !error && (
          <Link href="/tim-kiem" className="inline-block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
            Tìm truyện theo tên
          </Link>
        )}
      </form>
    </section>
  );
}
