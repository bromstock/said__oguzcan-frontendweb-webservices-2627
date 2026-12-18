import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DrizzleQueryError } from 'drizzle-orm';
import { DrizzleService } from '../drizzle/drizzle.service';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  let moduleRef: TestingModule;
  let service: CategoriesService;

  beforeEach(async () => {
    const driverError = Object.assign(new Error('Duplicate entry'), {
      code: 'ER_DUP_ENTRY',
    });
    const queryError = new DrizzleQueryError(
      'insert into categories',
      undefined,
      driverError,
    );
    const database = {
      db: {
        select: jest.fn().mockReturnValue({
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockResolvedValue([]),
          }),
        }),
        insert: jest.fn().mockReturnValue({
          values: jest.fn().mockReturnValue({
            $returningId: jest.fn().mockRejectedValue(queryError),
          }),
        }),
      },
    };

    moduleRef = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: DrizzleService, useValue: database },
      ],
    }).compile();
    service = moduleRef.get(CategoriesService);
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  it('maps a wrapped duplicate-key database error to conflict', async () => {
    await expect(service.create({ name: 'Processor' })).rejects.toThrow(
      ConflictException,
    );
  });
});
