import { Module } from '@nestjs/common';
import { OrgInventoryController, OrgListingsController, PublicListingsController } from './inventory.controller.js';
import { InventoryService } from './inventory.service.js';

@Module({
  controllers: [OrgInventoryController, OrgListingsController, PublicListingsController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
