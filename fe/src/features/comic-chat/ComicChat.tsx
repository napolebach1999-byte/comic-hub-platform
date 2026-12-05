"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, BookOpen, RotateCcw } from "lucide-react";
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
  clue: string;
  answer: ChatReply;
};

const statusLabels = { ONGOING: "Đang ra", COMPLETED: "Hoàn thành", HIATUS: "Tạm dừng", CANCELLED: "Đã hủy" };

const inputLimit = 600;

export function ComicChat({ compact = false }: { compact?: boolean }) {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [excludedSlugs, setExcludedSlugs] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [pendingClue, setPendingClue] = useState<string | null>(null);
  const [error, setError] = useState("");
  const scrollArea = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const area = scrollArea.current;
    if (area) area.scrollTop = area.scrollHeight;
  }, [exchanges, pendingClue, error]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clue = draft.trim();
    if (!clue || pendingClue) return;

    setPendingClue(clue);
    setError("");
    const turns = exchanges.slice(-4).flatMap(({ clue, answer }) => [
      { role: "user", content: clue },
      { role: "assistant", content: [answer.reply, ...answer.candidates.map((comic, i) => `${i + 1}. ${comic.name}`)].join("\n").slice(0, inputLimit) },
    ]);

    try {
      const answer = await clientApiPost("/comic-chat/messages", replySchema, {
        excludedSlugs,
        turns: [...turns, { role: "user", content: clue }],
      });
      setExchanges((previous) => [...previous, { clue, answer }]);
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

  return (
    <section className={`mx-auto flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground ${compact ? "h-[min(36rem,calc(100dvh-6rem))]" : ""}`}>
      <header className="flex items-center justify-between gap-3 border-b px-4 py-4 sm:px-6">
        <h1 className="text-lg font-semibold sm:text-xl">Tìm truyện quên tên</h1>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={resetChat}
          disabled={Boolean(pendingClue)}
        >
          <RotateCcw aria-hidden="true" />
          Chat mới
        </Button>
      </header>

      <div
        ref={scrollArea}
        role="log"
        aria-label="Cuộc trò chuyện tìm truyện"
        className={`space-y-6 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 ${compact ? "min-h-0 flex-1" : "h-[min(57vh,40rem)] min-h-64"}`}
      >
        {exchanges.length === 0 && !pendingClue && (
          <div className="mx-auto flex h-full max-w-sm flex-col items-center justify-center gap-3 text-center">
            <BookOpen aria-hidden="true" className="size-8 text-primary" />
            <p className="font-medium">Bạn còn nhớ chi tiết nào về truyện?</p>
            <p className="text-sm text-muted-foreground">
              Hãy kể về nhân vật, bối cảnh hoặc một cảnh bạn còn nhớ.
            </p>
          </div>
        )}

        {exchanges.map(({ clue, answer }, index) => (
          <div key={index} className="space-y-4">
            <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-muted px-4 py-3 text-sm">
              <span className="sr-only">Bạn. </span>{clue}
            </p>
            <div className="max-w-xl space-y-3">
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                <span className="sr-only">Trợ lý. </span>{answer.reply}
              </p>
              {answer.candidates.length > 0 && (
                <ul className="space-y-2">
                  {answer.candidates.map((comic) => (
                    <li key={comic.slug}>
                      <Link
                        href={`/truyen/${encodeURIComponent(comic.slug)}`}
                        prefetch={false}
                        className="flex gap-3 rounded-xl border p-2 hover:bg-muted"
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
            <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-muted px-4 py-3 text-sm">
              {pendingClue}
            </p>
            <p role="status" className="text-sm text-muted-foreground">Đang tìm truyện…</p>
          </div>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 border-t p-4">
        <div className="flex items-end gap-2 rounded-xl border p-2 focus-within:ring-2 focus-within:ring-ring">
          <label htmlFor="comic-clue" className="sr-only">Manh mối về truyện</label>
          <textarea
            ref={input}
            id="comic-clue"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={inputLimit}
            readOnly={Boolean(pendingClue)}
            placeholder="Ví dụ: Mình nhớ nhân vật chính phải vượt qua từng tầng của một tòa tháp…"
            rows={2}
            className="min-h-10 w-full resize-none bg-transparent p-2 text-sm outline-none"
          />
          <Button type="submit" size="icon" aria-label="Gửi manh mối" disabled={!draft.trim() || Boolean(pendingClue)}>
            <ArrowUp aria-hidden="true" />
          </Button>
        </div>
        <Link href="/tim-kiem" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
          Tìm truyện theo tên
        </Link>
      </form>
    </section>
  );
}
