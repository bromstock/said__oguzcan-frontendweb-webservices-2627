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
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CreateBuildDto } from './create-build.dto';
import { BuildQueryDto } from './buildQuery.dto';
import {
  BuildComponentResponseDto,
  BuildListItemDto,
  BuildListResponseDto,
} from './buildListResponse.dto';
import { CurrentUserId } from '../auth/current-user-id.decorator';
import { CurrentUserRole } from '../auth/current-user-role.decorator';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { UpdateBuildComponentDto } from '../build-components/update-build-component.dto';
import { BuildsService } from './builds.service';
import { UpdateBuildDto } from './update-build.dto';

@Controller('builds')
@ApiTags('Builds')
@ApiSecurity('session-cookie')
@UseGuards(SessionAuthGuard)
export class BuildsController {
  constructor(private readonly buildsService: BuildsService) {}

  @Get()
  @ApiOperation({ summary: "List the current user's builds" })
  @ApiOkResponse({ type: BuildListResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  getBuilds(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Query() query: BuildQueryDto,
  ): Promise<BuildListResponseDto> {
    return this.buildsService.findAll(query, userId, role === 'admin');
  }

  @Get(':buildId')
  @ApiOperation({ summary: 'Get a build by ID' })
  @ApiOkResponse({ type: BuildListItemDto })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  getBuild(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Param('buildId', ParseIntPipe) buildId: number,
  ) {
    return this.buildsService.findOne(buildId, userId, role === 'admin');
  }

  @Get(':buildId/components')
  @ApiOperation({ summary: 'List the components in a build' })
  @ApiOkResponse({ type: BuildComponentResponseDto, isArray: true })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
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
  @ApiOperation({ summary: 'Find builds with matching categories' })
  @ApiOkResponse({ type: BuildListItemDto, isArray: true })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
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
  @ApiOperation({ summary: 'Create a build' })
  @ApiCreatedResponse({ type: BuildListItemDto })
  @ApiBadRequestResponse({ description: 'The build data is invalid.' })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  createBuild(
    @CurrentUserId() userId: string,
    @Body() body: CreateBuildDto,
  ) {
    return this.buildsService.create(body, userId);
  }

  @Put(':buildId')
  @ApiOperation({ summary: 'Update a build' })
  @ApiOkResponse({ type: BuildListItemDto })
  @ApiBadRequestResponse({ description: 'The build data is invalid.' })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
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
  @ApiOperation({ summary: 'Delete a build' })
  @ApiNoContentResponse({ description: 'The build was deleted.' })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  deleteBuild(
    @CurrentUserId() userId: string,
    @CurrentUserRole() role: string,
    @Param('buildId', ParseIntPipe) buildId: number,
  ) {
    return this.buildsService.remove(buildId, userId, role === 'admin');
  }

  @Post(':buildId/components/:componentId')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a component to a build' })
  @ApiCreatedResponse({ type: BuildComponentResponseDto, isArray: true })
  @ApiBadRequestResponse({ description: 'The component cannot be added.' })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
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
  @ApiOperation({ summary: 'Update a component quantity in a build' })
  @ApiOkResponse({ type: BuildComponentResponseDto })
  @ApiBadRequestResponse({ description: 'The quantity is invalid.' })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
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
  @ApiOperation({ summary: 'Remove a component from a build' })
  @ApiNoContentResponse({ description: 'The component was removed.' })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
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
