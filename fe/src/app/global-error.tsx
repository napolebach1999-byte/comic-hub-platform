"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import Link from "next/link";

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="vi">
      <body>
        <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
          <section className="w-full max-w-md rounded-lg border bg-card p-6 text-center shadow-sm">
            <p className="text-sm font-medium text-muted-foreground">Lỗi hệ thống</p>
            <h1 className="mt-2 text-2xl font-semibold">Không tải được ứng dụng</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Bạn có thể tải lại trang hoặc quay về trang chủ.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                onClick={() => window.location.reload()}
              >
                Tải lại
              </button>
              <Link
                className="rounded-md border px-4 py-2 text-sm font-medium"
                href="/"
              >
                Về trang chủ
              </Link>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
