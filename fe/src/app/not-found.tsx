import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/shared/ui";

export default function NotFound() {
  return (
    <ErrorState
      title="Không tìm thấy nội dung"
      message="Trang bạn cần tìm không tồn tại hoặc đã bị gỡ."
      action={
        <Button asChild>
          <Link href="/">Về trang chủ</Link>
        </Button>
      }
    />
  );
}
