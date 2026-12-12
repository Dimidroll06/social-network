import { Controller } from '@nestjs/common';
import { EventPattern } from '@nestjs/microservices';
import { POST_EVENT_TYPES, postLikeEventSchema } from '@social-network/contracts';
import { PrismaService } from '../prisma/prisma.service';

const LIKED_DELTA = 1;
const UNLIKED_DELTA = -1;
const ONE = 1;
const ZERO = 0;

@Controller()
export class PostEventsConsumer {
  constructor(private readonly prisma: PrismaService) {}

  @EventPattern(POST_EVENT_TYPES.Liked)
  async handleLiked(payload: unknown): Promise<void> {
    await this.apply(payload, LIKED_DELTA);
  }

  @EventPattern(POST_EVENT_TYPES.Unliked)
  async handleUnliked(payload: unknown): Promise<void> {
    await this.apply(payload, UNLIKED_DELTA);
  }

  private async apply(payload: unknown, delta: number): Promise<void> {
    const parsed = postLikeEventSchema.safeParse(payload);

    if (!parsed.success) {
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      const inserted = await tx.processedEvent.createMany({
        data: [{ eventId: parsed.data.eventId }],
        skipDuplicates: true,
      });

      if (inserted.count === ZERO) {
        return;
      }

      if (delta > ZERO) {
        await tx.post.updateMany({
          data: { likeCount: { increment: ONE } },
          where: { id: parsed.data.postId },
        });

        return;
      }

      await tx.post.updateMany({
        data: { likeCount: { decrement: ONE } },
        where: { id: parsed.data.postId, likeCount: { gt: ZERO } },
      });
    });
  }
}
