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
} from '@nestjs/common';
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
  @HttpCode(HttpStatus.CREATED)
  createComponent(@Body() body: CreateComponentDto) {
    return this.componentsService.create(body);
  }
}
