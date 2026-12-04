import { ComicEmbeddingsService } from './comic-embeddings.service';
import { Module } from '@nestjs/common';
import { ComicChatController } from './comic-chat.controller';
import { ComicChatService } from './comic-chat.service';

@Module({
  controllers: [ComicChatController],
  providers: [ComicChatService, ComicEmbeddingsService],
})
export class ComicChatModule {}
