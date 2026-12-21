#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/971bf7f2d8a5b32fbf695b734849424bd850289a71d77492c1aaf6f7f0cc867f/contract';
import endContract from '../../snapshots/971bf7f2d8a5b32fbf695b734849424bd850289a71d77492c1aaf6f7f0cc867f/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ef1a4d56010a79f6f63a5d1e319196227fe178ca762f570f843b07260f1cfbf7/contract';
import startContract from '../../snapshots/ef1a4d56010a79f6f63a5d1e319196227fe178ca762f570f843b07260f1cfbf7/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, sql } from '@prisma/orm-postgres/migration';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';

// Every row made before teams is personal, so its workspace is the user who made it (prompts/08-teams.md).
const { sql: db, contract } = postgres({ contract: contractFromJson<End>(endContract) });

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      ...this.renameColumn({
        schema: 'public',
        table: 'UsageMonth',
        column: 'userId',
        to: 'workspaceId',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_chatId_userId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Chat',
        constraint: 'Chat_userId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Generation',
        constraint: 'Generation_chatId_userId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Generation',
        constraint: 'Generation_userId_usageMonth_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Message',
        constraint: 'Message_chatId_userId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'UsageMonth',
        constraint: 'UsageMonth_userId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({ schema: 'public', table: 'Chat', constraint: 'Chat_id_userId_key' }),
      this.dropConstraint({
        schema: 'public',
        table: 'Generation',
        constraint: 'Generation_userId_idempotencyKey_key',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Message',
        constraint: 'Message_userId_idempotencyKey_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'Asset',
        index: 'Asset_chatId_userId_idx_78a5fc80',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'Chat',
        index: 'Chat_userId_updatedAt_idx_250a33c8',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_chatId_userId_idx_78a5fc80',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_userId_usageMonth_idx_063e73be',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'Message',
        index: 'Message_chatId_userId_idx_78a5fc80',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'UsageMonth',
        index: 'UsageMonth_userId_idx_a489d58a',
      }),
      this.addColumn({
        schema: 'public',
        table: 'Asset',
        column: col('workspaceId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(contract, 'backfill-Asset-workspaceId', {
        backfillsColumn: { schema: 'public', table: 'Asset', column: 'workspaceId' },
        check: () => db.public.Asset.select('id').where((f, fns) => fns.eq(f.workspaceId, null)).limit(1),
        run: () => db.public.Asset.update((f) => ({ workspaceId: f.userId })).where((f, fns) => fns.eq(f.workspaceId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'Asset', column: 'workspaceId' }),
      this.addColumn({
        schema: 'public',
        table: 'Chat',
        column: col('workspaceId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(contract, 'backfill-Chat-workspaceId', {
        backfillsColumn: { schema: 'public', table: 'Chat', column: 'workspaceId' },
        check: () => db.public.Chat.select('id').where((f, fns) => fns.eq(f.workspaceId, null)).limit(1),
        run: () => db.public.Chat.update((f) => ({ workspaceId: f.userId })).where((f, fns) => fns.eq(f.workspaceId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'Chat', column: 'workspaceId' }),
      this.addColumn({
        schema: 'public',
        table: 'Generation',
        column: col('workspaceId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(contract, 'backfill-Generation-workspaceId', {
        backfillsColumn: { schema: 'public', table: 'Generation', column: 'workspaceId' },
        check: () => db.public.Generation.select('id').where((f, fns) => fns.eq(f.workspaceId, null)).limit(1),
        run: () => db.public.Generation.update((f) => ({ workspaceId: f.userId })).where((f, fns) => fns.eq(f.workspaceId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'Generation', column: 'workspaceId' }),
      this.addColumn({
        schema: 'public',
        table: 'Message',
        column: col('workspaceId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(contract, 'backfill-Message-workspaceId', {
        backfillsColumn: { schema: 'public', table: 'Message', column: 'workspaceId' },
        check: () => db.public.Message.select('id').where((f, fns) => fns.eq(f.workspaceId, null)).limit(1),
        run: () => db.public.Message.update((f) => ({ workspaceId: f.userId })).where((f, fns) => fns.eq(f.workspaceId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'Message', column: 'workspaceId' }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_personal_is_own_e26541e9',
        expression: sql`left("workspaceId", 4) = 'org_' OR "workspaceId" = "userId"`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Chat',
        constraint: 'Chat_personal_is_own_e26541e9',
        expression: sql`left("workspaceId", 4) = 'org_' OR "workspaceId" = "userId"`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'Chat',
        constraint: 'Chat_id_workspaceId_key',
        columns: ['id', 'workspaceId'],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Generation',
        constraint: 'Generation_personal_is_own_e26541e9',
        expression: sql`left("workspaceId", 4) = 'org_' OR "workspaceId" = "userId"`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'Generation',
        constraint: 'Generation_workspaceId_idempotencyKey_key',
        columns: ['workspaceId', 'idempotencyKey'],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Message',
        constraint: 'Message_personal_is_own_e26541e9',
        expression: sql`left("workspaceId", 4) = 'org_' OR "workspaceId" = "userId"`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'Message',
        constraint: 'Message_workspaceId_idempotencyKey_key',
        columns: ['workspaceId', 'idempotencyKey'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Asset',
        index: 'Asset_chatId_workspaceId_idx_d425fe44',
        columns: ['chatId', 'workspaceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Asset',
        index: 'Asset_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Chat',
        index: 'Chat_workspaceId_updatedAt_idx_b4b686df',
        columns: ['workspaceId', { name: 'updatedAt', direction: 'desc' }],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_chatId_workspaceId_idx_d425fe44',
        columns: ['chatId', 'workspaceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_workspaceId_usageMonth_idx_cff81e1a',
        columns: ['workspaceId', 'usageMonth'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Message',
        index: 'Message_chatId_workspaceId_idx_d425fe44',
        columns: ['chatId', 'workspaceId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Message',
        index: 'Message_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Asset',
        foreignKey: {
          name: 'Asset_chatId_workspaceId_fkey',
          columns: ['chatId', 'workspaceId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'workspaceId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Asset',
        foreignKey: {
          name: 'Asset_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Chat',
        foreignKey: {
          name: 'Chat_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_chatId_workspaceId_fkey',
          columns: ['chatId', 'workspaceId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'workspaceId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_workspaceId_usageMonth_fkey',
          columns: ['workspaceId', 'usageMonth'],
          references: { schema: 'public', table: 'UsageMonth', columns: ['workspaceId', 'month'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_chatId_workspaceId_fkey',
          columns: ['chatId', 'workspaceId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'workspaceId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
