import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ClientsModule } from '@nestjs/microservices';
import { EventBus, eventBusClient } from '@app/common';
import { ConversationsController } from './conversations.controller';
import { HealthController } from './health.controller';
import { PrismaService } from './prisma.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ClientsModule.register([eventBusClient]),
  ],
  controllers: [HealthController, ConversationsController],
  providers: [PrismaService, EventBus],
})
export class ConversationModule {}
