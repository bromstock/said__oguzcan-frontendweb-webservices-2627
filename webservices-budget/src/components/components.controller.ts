import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdminGuard } from '../auth/admin.guard';
import { CurrentUserId } from '../auth/current-user-id.decorator';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CreateComponentDto } from './create-component.dto';
import { ComponentsService } from './components.service';
import { ComponentQueryDto } from './componentQuery.dto';
import {
  ComponentListItemDto,
  ComponentListResponseDto,
} from './componentListResponse.dto';

@Controller('components')
@ApiTags('Components')
export class ComponentsController {
  constructor(private readonly componentsService: ComponentsService) {}

  @Get()
  @ApiOperation({ summary: 'List components' })
  @ApiOkResponse({ type: ComponentListResponseDto })
  getComponents(
    @Query() query: ComponentQueryDto,
  ): Promise<ComponentListResponseDto> {
    return this.componentsService.findAll(query);
  }

  @Get(':componentId')
  @ApiOperation({ summary: 'Get a component by ID' })
  @ApiOkResponse({ type: ComponentListItemDto })
  getComponent(@Param('componentId', ParseIntPipe) componentId: number) {
    return this.componentsService.findOne(componentId);
  }

  @Post()
  @UseGuards(SessionAuthGuard, AdminGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiSecurity('session-cookie')
  @ApiOperation({ summary: 'Create a component (admin only)' })
  @ApiCreatedResponse({ type: ComponentListItemDto })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  @ApiForbiddenResponse({ description: 'Administrator role is required.' })
  createComponent(
    @CurrentUserId() userId: string,
    @Body() body: CreateComponentDto,
  ) {
    return this.componentsService.create(body, userId);
  }
}
