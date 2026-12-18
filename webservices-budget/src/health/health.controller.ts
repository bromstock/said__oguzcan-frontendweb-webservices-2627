import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

@Controller('health')
@ApiTags('Health')
export class HealthController {
  @Get('ping')
  @ApiOperation({ summary: 'Check API health' })
  @ApiOkResponse({ type: String, description: 'The API is responding.' })
  ping(): string {
    return 'pong';
  }
}
