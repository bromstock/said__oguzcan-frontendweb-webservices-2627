import { ApiPropertyOptional } from '@nestjs/swagger';

export class DeleteOwnAccountDto {
  @ApiPropertyOptional({
    description:
      'Current password. Required when the Better Auth session is not fresh.',
  })
  password?: string;
}
