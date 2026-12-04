import type { Metadata } from "next";
import { ComicChat } from "@/features/comic-chat/ComicChat";
import { PageContainer } from "@/shared/ui";

export const metadata: Metadata = {
  title: "Tìm truyện quên tên",
  description: "Trò chuyện với AI để tìm lại truyện tranh từ những chi tiết bạn còn nhớ.",
};

export default function ComicChatPage() {
  return (
    <PageContainer>
      <ComicChat />
    </PageContainer>
  );
}
