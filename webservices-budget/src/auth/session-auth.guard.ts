import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import { eq } from 'drizzle-orm';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest } from './authenticated-request';
import { DrizzleService } from '../drizzle/drizzle.service';
import { users } from '../drizzle/schema';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly database: DrizzleService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request =
      context.switchToHttp().getRequest<AuthenticatedRequest>();
    const session = await this.authService.auth.api.getSession({
      headers: fromNodeHeaders(request.headers),
    });

    if (!session) {
      throw new UnauthorizedException('Authentication required');
    }

    const [user] = await this.database.db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, session.user.id));
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    request.authUserId = session.user.id;
    request.authUserRole = user.role;
    return true;
  }
}
