import { Module } from '@nestjs/common';
import { AdminGuard } from './admin.guard';
import { AuthService } from './auth.service';
import { SessionAuthGuard } from './session-auth.guard';

@Module({
  providers: [AuthService, AdminGuard, SessionAuthGuard],
  exports: [AuthService, AdminGuard, SessionAuthGuard],
})
export class AuthModule {}
