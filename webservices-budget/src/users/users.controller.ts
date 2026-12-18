import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { AdminGuard } from '../auth/admin.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request';
import { CurrentUserId } from '../auth/current-user-id.decorator';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { DeleteOwnAccountDto } from './delete-own-account.dto';
import { UsersService } from './users.service';

@Controller('users')
@ApiTags('Users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Delete('me')
  @UseGuards(SessionAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiSecurity('session-cookie')
  @ApiOperation({
    summary: 'Delete the signed-in user account',
    description:
      'Requires a fresh session or the current password. The last administrator cannot delete their account.',
  })
  @ApiBody({ type: DeleteOwnAccountDto, required: false })
  @ApiNoContentResponse({ description: 'The account was deleted.' })
  @ApiBadRequestResponse({
    description: 'The password is invalid or the session is not fresh.',
  })
  @ApiConflictResponse({
    description: 'The last administrator account cannot be deleted.',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  async deleteOwnAccount(
    @Req() request: AuthenticatedRequest,
    @Body() body: DeleteOwnAccountDto | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const headers = await this.usersService.deleteOwnAccount(request, body);
    const cookies = headers.getSetCookie();
    if (cookies.length > 0) {
      response.setHeader('Set-Cookie', cookies);
    }
  }

  @Delete(':userId')
  @UseGuards(SessionAuthGuard, AdminGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiSecurity('session-cookie')
  @ApiOperation({ summary: 'Delete another user account (admin only)' })
  @ApiNoContentResponse({ description: 'The account was deleted.' })
  @ApiBadRequestResponse({
    description: 'Use the self-service route to delete your own account.',
  })
  @ApiConflictResponse({
    description: 'The last administrator account cannot be deleted.',
  })
  @ApiForbiddenResponse({
    description: 'Administrator role is required.',
  })
  @ApiNotFoundResponse({ description: 'User not found.' })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  deleteUser(
    @Param('userId') userId: string,
    @CurrentUserId() requesterId: string,
  ): Promise<void> {
    return this.usersService.deleteUserAsAdmin(userId, requesterId);
  }
}
