import { Injectable } from '@nestjs/common';
import { IProcessedMessageRepository } from '@/application/ports/processed-message.repository.interface';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaProcessedMessageRepository implements IProcessedMessageRepository {
  constructor(private readonly prisma: PrismaService) {}

  async wasProcessed(messageId: string): Promise<boolean> {
    const row = await this.prisma.processedMessage.findUnique({ where: { messageId } });
    return !!row;
  }

  async markProcessed(messageId: string, type: string): Promise<void> {
    await this.prisma.processedMessage.upsert({
      where: { messageId },
      update: {},
      create: { messageId, type },
    });
  }
}
