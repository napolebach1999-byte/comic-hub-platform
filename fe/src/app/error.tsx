"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/shared/ui";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <ErrorState
      title="Không tải được trang"
      message="Bạn có thể thử tải lại trang."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={reset}>
            Thử lại
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Về trang chủ</Link>
          </Button>
        </div>
      }
    />
  );
}
