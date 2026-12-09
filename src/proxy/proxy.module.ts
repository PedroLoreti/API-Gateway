import { Module } from '@nestjs/common';
import { RoutingModule } from '../routing/routing.module.js';
import { ProxyService } from './proxy.service.js';

@Module({
  imports: [RoutingModule],
  providers: [ProxyService],
  exports: [ProxyService],
})
export class ProxyModule {}
