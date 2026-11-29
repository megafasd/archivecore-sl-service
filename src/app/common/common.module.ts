import { Global, Module } from '@nestjs/common';
import { ClientsModule } from '@nestjs/microservices';
import { redisOptions } from './configs/redis-config';
import { EVENT_BUS_CLIENT } from './constants/event.constants';
import { EventBusService } from './services/event-bus.service';
import { PrismaService } from './services/prisma.service';

/** Database and event bus, shared by every feature module. */
@Global()
@Module({
  imports: [
    ClientsModule.register([{ name: EVENT_BUS_CLIENT, ...redisOptions() }]),
  ],
  providers: [PrismaService, EventBusService],
  exports: [PrismaService, EventBusService],
})
export class CommonModule {}
