import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { TokenBucketRateLimit } from '../rate-limit/decorators/token-bucket.decorator';
import { ComicChatService } from './comic-chat.service';
import { ComicChatDto } from './dto/comic-chat.dto';

@Controller('comic-chat')
export class ComicChatController {
  constructor(private readonly comicChat: ComicChatService) {}

  @Post('messages')
  @HttpCode(HttpStatus.OK)
  @TokenBucketRateLimit({
    capacity: 5,
    refillRate: 1,
    refillIntervalMs: 12_000,
    cost: 1,
    keyPrefix: 'comic-chat',
  })
  send(@Body() request: ComicChatDto) {
    return this.comicChat.reply(request.turns, request.excludedSlugs ?? []);
  }
}
