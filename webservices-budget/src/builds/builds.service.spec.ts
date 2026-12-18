import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DrizzleService } from '../drizzle/drizzle.service';
import { BuildsService } from './builds.service';
import { UpdateBuildDto } from './update-build.dto';

describe('BuildsService', () => {
  let moduleRef: TestingModule;
  let service: BuildsService;
  let transaction: jest.Mock;

  beforeEach(async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        build_id: 1,
        name: 'Owner build',
        description: null,
        user_id: 'owner-id',
        user: { id: 'owner-id', name: 'Owner', email: 'owner@example.test' },
        categories: [],
        buildComponents: [],
      },
    ]);
    transaction = jest.fn();
    const database = {
      db: {
        query: { builds: { findMany } },
        transaction,
      },
    };

    moduleRef = await Test.createTestingModule({
      providers: [
        BuildsService,
        { provide: DrizzleService, useValue: database },
      ],
    }).compile();
    service = moduleRef.get(BuildsService);
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  it('rejects update fields outside the allowlist before writing', async () => {
    const body = Object.assign(new UpdateBuildDto(), {
      user_id: 'another-user',
    });

    await expect(service.update(1, body, 'owner-id')).rejects.toThrow(
      BadRequestException,
    );
    expect(transaction).not.toHaveBeenCalled();
  });
});
