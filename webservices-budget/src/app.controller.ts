import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';

@Controller()
@ApiTags('General')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Get the API welcome message' })
  @ApiOkResponse({ type: String, description: 'The welcome message.' })
  getHello(): string {
    return this.appService.getHello();
  }
}
