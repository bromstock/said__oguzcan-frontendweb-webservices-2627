import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { count, eq } from 'drizzle-orm';
import { fromNodeHeaders } from 'better-auth/node';
import { isAPIError } from 'better-auth/api';
import type { AuthenticatedRequest } from '../auth/authenticated-request';
import { AuthService } from '../auth/auth.service';
import { DrizzleService } from '../drizzle/drizzle.service';
import { apikey, users } from '../drizzle/schema';
import { DeleteOwnAccountDto } from './delete-own-account.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly database: DrizzleService,
    private readonly authService: AuthService,
  ) {}

  async deleteOwnAccount(
    request: AuthenticatedRequest,
    body: DeleteOwnAccountDto | undefined,
  ): Promise<Headers> {
    if (
      body !== undefined &&
      (body === null || typeof body !== 'object' || Array.isArray(body))
    ) {
      throw new BadRequestException('The request body must be an object');
    }
    if (body && Object.keys(body).some((field) => field !== 'password')) {
      throw new BadRequestException('The request contains unsupported fields');
    }
    if (
      body?.password !== undefined &&
      (typeof body.password !== 'string' || body.password.length === 0)
    ) {
      throw new BadRequestException('Password must be a non-empty string');
    }

    try {
      const { headers } = await this.authService.auth.api.deleteUser({
        body: body?.password ? { password: body.password } : {},
        headers: fromNodeHeaders(request.headers),
        returnHeaders: true,
      });
      return headers;
    } catch (error) {
      if (isAPIError(error)) {
        throw new HttpException(
          error.body ?? { message: error.message },
          error.statusCode,
        );
      }
      throw error;
    }
  }

  async deleteUserAsAdmin(userId: string, requesterId: string): Promise<void> {
    if (!userId.trim()) {
      throw new BadRequestException('User ID is required');
    }
    if (userId === requesterId) {
      throw new BadRequestException(
        'Use the self-service route to delete your own account',
      );
    }

    const [target] = await this.database.db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, userId));
    if (!target) {
      throw new NotFoundException('User not found');
    }
    if (target.role === 'admin') {
      const [adminCount] = await this.database.db
        .select({ total: count() })
        .from(users)
        .where(eq(users.role, 'admin'));
      if (adminCount.total <= 1) {
        throw new ConflictException('The last administrator cannot be deleted');
      }
    }

    const context = await this.authService.auth.$context;
    await context.internalAdapter.deleteUser(userId);
    await context.internalAdapter.deleteUserSessions(userId);
    if (await context.internalAdapter.findUserById(userId)) {
      throw new InternalServerErrorException('User deletion failed');
    }
    await this.database.db.delete(apikey).where(eq(apikey.referenceId, userId));
  }
}
