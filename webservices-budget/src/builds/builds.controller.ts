import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CreateBuildDto } from './create-build.dto';
import { BuildQueryDto } from './buildQuery.dto';
import type { BuildListResponseDto } from './buildListResponse.dto';
import { CurrentUserId } from '../auth/current-user-id.decorator';
import { CurrentUserRole } from '../auth/current-user-role.decorator';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { UpdateBuildComponentDto } from '../build-components/update-build-component.dto';
import { BuildsService } from './builds.service';
import { UpdateBuildDto } from './update-build.dto';

@Controller('builds')
@UseGuards(SessionAuthGuard)
export class BuildsController {
  constructor(private readonly buildsService: BuildsService) {}

  @Get()
  getBuilds(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Query() query: BuildQueryDto,
  ): Promise<BuildListResponseDto> {
    return this.buildsService.findAll(query, userId, role === 'admin');
  }

  @Get(':buildId')
  getBuild(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Param('buildId', ParseIntPipe) buildId: number,
  ) {
    return this.buildsService.findOne(buildId, userId, role === 'admin');
  }

  @Get(':buildId/components')
  getComponents(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Param('buildId', ParseIntPipe) buildId: number,
  ) {
    return this.buildsService.findComponents(
      buildId,
      userId,
      role === 'admin',
    );
  }

  @Get(':buildId/categories')
  getBuildsWithSameCategories(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Param('buildId', ParseIntPipe) buildId: number,
  ) {
    return this.buildsService.findRelatedBuilds(
      buildId,
      userId,
      role === 'admin',
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createBuild(
    @CurrentUserId() userId: string,
    @Body() body: CreateBuildDto,
  ) {
    return this.buildsService.create(body, userId);
  }

  @Put(':buildId')
  updateBuild(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Param('buildId', ParseIntPipe) buildId: number,
    @Body() body: UpdateBuildDto,
  ) {
    return this.buildsService.update(buildId, body, userId, role === 'admin');
  }

  @Delete(':buildId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteBuild(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Param('buildId', ParseIntPipe) buildId: number,
  ) {
    return this.buildsService.remove(buildId, userId, role === 'admin');
  }

  @Post(':buildId/components/:componentId')
  @HttpCode(HttpStatus.CREATED)
  addBuildComponent(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Param('buildId', ParseIntPipe) buildId: number,
    @Param('componentId', ParseIntPipe) componentId: number,
    @Body() body: UpdateBuildComponentDto | undefined,
  ) {
    return this.buildsService.addComponent(
      buildId,
      componentId,
      body?.quantity,
      userId,
      role === 'admin',
    );
  }

  @Put(':buildId/components/:componentId')
  updateBuildComponent(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Param('buildId', ParseIntPipe) buildId: number,
    @Param('componentId', ParseIntPipe) componentId: number,
    @Body() body: UpdateBuildComponentDto | undefined,
  ) {
    return this.buildsService.updateComponent(
      buildId,
      componentId,
      body,
      userId,
      role === 'admin',
    );
  }

  @Delete(':buildId/components/:componentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteBuildComponent(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Param('buildId', ParseIntPipe) buildId: number,
    @Param('componentId', ParseIntPipe) componentId: number,
  ) {
    return this.buildsService.removeComponent(
      buildId,
      componentId,
      userId,
      role === 'admin',
    );
  }
}
