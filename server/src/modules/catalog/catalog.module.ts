import { Module } from '@nestjs/common';
import { AdminCatalogController, CatalogController, OrgExperiencesController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';

@Module({
  controllers: [CatalogController, AdminCatalogController, OrgExperiencesController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
