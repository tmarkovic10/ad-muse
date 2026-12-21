#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/971bf7f2d8a5b32fbf695b734849424bd850289a71d77492c1aaf6f7f0cc867f/contract';
import startContract from '../../snapshots/971bf7f2d8a5b32fbf695b734849424bd850289a71d77492c1aaf6f7f0cc867f/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/9fc0cf161ba96958f8ec2accd59ae0e57f922097dbf1b625b9254c2143ae136a/contract';
import endContract from '../../snapshots/9fc0cf161ba96958f8ec2accd59ae0e57f922097dbf1b625b9254c2143ae136a/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Chat',
        column: col('deletedAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'UsageMonth',
        column: col('deletedCost', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'UsageMonth',
        constraint: 'UsageMonth_deleted_cost_within_used_18f5a576',
        expression: sql`"deletedCost" >= 0 AND "deletedCost" <= used`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
