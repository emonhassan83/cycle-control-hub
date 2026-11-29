import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { CurrentUser, Permissions, Public, Roles, Tenant } from '../../common/decorators.js';
import { ObjectIdPipe } from '../../common/http.js';
import {
  AdminModelQueryDto,
  BrandDto,
  CategoryDto,
  CategoryQueryDto,
  CreateExperienceDto,
  CreateModelDto,
  ExperienceQueryDto,
  MakeDto,
  ModelQueryDto,
  UpdateBrandDto,
  UpdateCategoryDto,
  UpdateExperienceDto,
  UpdateMakeDto,
  UpdateModelDto,
} from './catalog.dto.js';
import { CatalogService } from './catalog.service.js';

const ORG_HEADER = { name: 'X-Organization-Id', required: false, description: 'Only needed when the caller belongs to several organizations' };

@ApiTags('Catalog')
@Public()
@Controller('catalog')
export class CatalogController {
  constructor(private readonly svc: CatalogService) {}

  @Get('makes')
  makes() {
    return this.svc.publicMakes();
  }

  @Get('models')
  models(@Query() q: ModelQueryDto) {
    return this.svc.publicModels(q);
  }

  @Get('models/:slug')
  model(@Param('slug') slug: string) {
    return this.svc.publicModel(slug);
  }

  @Get('categories')
  categories(@Query() q: CategoryQueryDto) {
    return this.svc.categoryList(q);
  }

  @Get('brands')
  brands() {
    return this.svc.brandList();
  }

  @Get('brands/:slug')
  brand(@Param('slug') slug: string) {
    return this.svc.brand(slug);
  }

  @Get('experiences')
  experiences(@Query() q: ExperienceQueryDto) {
    return this.svc.publicExperiences(q);
  }

  @Get('experiences/:slug')
  experience(@Param('slug') slug: string) {
    return this.svc.publicExperience(slug);
  }
}

@ApiTags('Admin · Catalog')
@ApiBearerAuth()
@Roles('super_admin')
@Controller('admin/catalog')
export class AdminCatalogController {
  constructor(private readonly svc: CatalogService) {}

  @Get('makes')
  makes() {
    return this.svc.makeList();
  }

  @Post('makes')
  createMake(@CurrentUser() user: AuthUser, @Body() dto: MakeDto) {
    return this.svc.createMake(user, dto);
  }

  @Patch('makes/:id')
  updateMake(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateMakeDto) {
    return this.svc.updateMake(user, id, dto);
  }

  @Delete('makes/:id')
  @HttpCode(200)
  deleteMake(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.deleteMake(user, id);
  }

  @Get('models')
  models(@Query() q: AdminModelQueryDto) {
    return this.svc.adminModels(q);
  }

  @Get('models/:id')
  model(@Param('id', ObjectIdPipe) id: string) {
    return this.svc.adminModel(id);
  }

  @Post('models')
  createModel(@CurrentUser() user: AuthUser, @Body() dto: CreateModelDto) {
    return this.svc.createModel(user, dto);
  }

  @Patch('models/:id')
  updateModel(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateModelDto) {
    return this.svc.updateModel(user, id, dto);
  }

  @Delete('models/:id')
  @HttpCode(200)
  deleteModel(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.deleteModel(user, id);
  }

  @Post('categories')
  createCategory(@CurrentUser() user: AuthUser, @Body() dto: CategoryDto) {
    return this.svc.createCategory(user, dto);
  }

  @Patch('categories/:id')
  updateCategory(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateCategoryDto) {
    return this.svc.updateCategory(user, id, dto);
  }

  @Delete('categories/:id')
  @HttpCode(200)
  deleteCategory(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.deleteCategory(user, id);
  }

  @Post('brands')
  createBrand(@CurrentUser() user: AuthUser, @Body() dto: BrandDto) {
    return this.svc.createBrand(user, dto);
  }

  @Patch('brands/:id')
  updateBrand(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateBrandDto) {
    return this.svc.updateBrand(user, id, dto);
  }

  @Delete('brands/:id')
  @HttpCode(200)
  deleteBrand(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.deleteBrand(user, id);
  }
}

@ApiTags('Org · Experiences')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org/experiences')
export class OrgExperiencesController {
  constructor(private readonly svc: CatalogService) {}

  @Get()
  @Permissions('org:manage')
  list(@Tenant() t: TenantContext, @Query() q: ExperienceQueryDto) {
    return this.svc.orgExperiences(t, q);
  }

  @Get(':id')
  @Permissions('org:manage')
  get(@Tenant() t: TenantContext, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.orgExperience(t, id);
  }

  @Post()
  @Permissions('org:manage')
  create(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: CreateExperienceDto) {
    return this.svc.createExperience(t, user, dto);
  }

  @Patch(':id')
  @Permissions('org:manage')
  update(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: UpdateExperienceDto) {
    return this.svc.updateExperience(t, user, id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  @Permissions('org:manage')
  remove(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.svc.deleteExperience(t, user, id);
  }
}
