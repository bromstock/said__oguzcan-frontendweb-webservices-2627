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
import { AdminGuard } from '../auth/admin.guard';
import { CurrentUserId } from '../auth/current-user-id.decorator';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CreateComponentDto } from './create-component.dto';
import { ComponentsService } from './components.service';
import { ComponentQueryDto } from './componentQuery.dto';
import type { ComponentListResponseDto } from './componentListResponse.dto';

@Controller('components')
export class ComponentsController {
  constructor(private readonly componentsService: ComponentsService) {}

  @Get()
  getComponents(
    @Query() query: ComponentQueryDto,
  ): Promise<ComponentListResponseDto> {
    return this.componentsService.findAll(query);
  }

  @Get(':componentId')
  getComponent(@Param('componentId', ParseIntPipe) componentId: number) {
    return this.componentsService.findOne(componentId);
  }

  @Post()
  @UseGuards(SessionAuthGuard, AdminGuard)
  @HttpCode(HttpStatus.CREATED)
  createComponent(
    @CurrentUserId() userId: string,
    @Body() body: CreateComponentDto,
  ) {
    return this.componentsService.create(body, userId);
  }
}
