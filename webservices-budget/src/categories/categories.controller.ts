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
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CreateCategoryDto } from './create-category.dto';
import { CategoriesService } from './categories.service';
import { CategoryQueryDto } from './categoryQuery.dto';
import { CategoryListResponseDto } from './categoryListResponse.dto';
import { CategoryComponentResponseDto } from './category-component-response.dto';
import { CategoryResponseDto } from './category-response.dto';

@Controller('categories')
@ApiTags('Categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'List categories' })
  @ApiOkResponse({ type: CategoryListResponseDto })
  getCategories(
    @Query() query: CategoryQueryDto,
  ): Promise<CategoryListResponseDto> {
    return this.categoriesService.getAll(query);
  }

  @Get(':categoriesId/components')
  @ApiOperation({ summary: 'List components in a category' })
  @ApiOkResponse({ type: CategoryComponentResponseDto, isArray: true })
  getCategoryComponents(
    @Param('categoriesId', ParseIntPipe) categoryId: number,
  ) {
    return this.categoriesService.findComponents(categoryId);
  }

  @Post()
  @UseGuards(SessionAuthGuard, AdminGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiSecurity('session-cookie')
  @ApiOperation({ summary: 'Create a category (admin only)' })
  @ApiCreatedResponse({ type: CategoryResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  @ApiForbiddenResponse({ description: 'Administrator role is required.' })
  createCategory(@Body() body: CreateCategoryDto) {
    return this.categoriesService.create(body);
  }
}
