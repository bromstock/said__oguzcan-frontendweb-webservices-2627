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
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CreateCategoryDto } from './create-category.dto';
import { CategoriesService } from './categories.service';
import { CategoryQueryDto } from './categoryQuery.dto';
import { CategoryListResponseDto } from './categoryListResponse.dto';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  getCategories(
    @Query() query: CategoryQueryDto,
  ): Promise<CategoryListResponseDto> {
    return this.categoriesService.getAll(query);
  }

  @Get(':categoriesId/components')
  getCategoryComponents(
    @Param('categoriesId', ParseIntPipe) categoryId: number,
  ) {
    return this.categoriesService.findComponents(categoryId);
  }

  @Post()
  @UseGuards(SessionAuthGuard, AdminGuard)
  @HttpCode(HttpStatus.CREATED)
  createCategory(@Body() body: CreateCategoryDto) {
    return this.categoriesService.create(body);
  }
}
