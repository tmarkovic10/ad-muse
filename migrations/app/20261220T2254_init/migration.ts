#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/ef1a4d56010a79f6f63a5d1e319196227fe178ca762f570f843b07260f1cfbf7/contract';
import endContract from '../../snapshots/ef1a4d56010a79f6f63a5d1e319196227fe178ca762f570f843b07260f1cfbf7/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'Asset',
        columns: [
          col('bytes', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('chatId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('cloudinaryAssetId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('format', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('generationId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('headline', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('height', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('parentId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('publicId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('width', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Asset_generation_matches_kind_f7f16ed0',
            sql`(kind = 'upload') = ("generationId" IS NULL)`,
          ),
          checkExpression(
            'Asset_headline_length_00508263',
            sql`headline IS NULL OR char_length(headline) <= 80`,
          ),
          checkExpression(
            'Asset_headline_on_result_9a5a5706',
            sql`kind = 'result' OR headline IS NULL`,
          ),
          checkExpression('Asset_kind_check_23a405b2', sql`"kind" IN ('upload', 'result')`),
          checkExpression(
            'Asset_parent_matches_kind_f407f4fa',
            sql`(kind = 'upload') = ("parentId" IS NULL)`,
          ),
          checkExpression(
            'Asset_size_positive_35c4a2f5',
            sql`width > 0 AND height > 0 AND bytes > 0`,
          ),
          checkExpression(
            'Asset_upload_file_80f4a9f7',
            sql`kind = 'result' OR (format IN ('jpg', 'png', 'webp') AND bytes <= 10485760)`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Chat',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('selectedAssetId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('Chat_title_length_e2615176', sql`char_length(title) BETWEEN 1 AND 80`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Generation',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('chatId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('cost', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('direction', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('error', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('finishedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('idempotencyKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('messageId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('prompt', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('providerTaskId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('sourceAssetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('startedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('usageMonth', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Generation_action_check_41d43407',
            sql`"action" IN ('generate', 'edit', 'background', 'remove', 'fill', 'upscale')`,
          ),
          checkExpression('Generation_cost_nonnegative_f036e88d', sql`cost >= 0`),
          checkExpression(
            'Generation_direction_key_1ca084a8',
            sql`direction IS NULL OR direction ~ '^[a-z]+(-[a-z]+)*-v[0-9]+$'`,
          ),
          checkExpression(
            'Generation_direction_needs_prompt_bc0d44aa',
            sql`direction IS NULL OR prompt IS NOT NULL`,
          ),
          checkExpression(
            'Generation_error_iff_failed_a778a81a',
            sql`(status = 'failed') = (error IS NOT NULL)`,
          ),
          checkExpression(
            'Generation_error_length_7299c496',
            sql`error IS NULL OR char_length(error) <= 300`,
          ),
          checkExpression(
            'Generation_finished_iff_done_bed5a4a2',
            sql`(status IN ('succeeded', 'failed')) = ("finishedAt" IS NOT NULL)`,
          ),
          checkExpression(
            'Generation_message_matches_action_6e9e3efe',
            sql`(action IN ('fill', 'upscale')) = ("messageId" IS NULL)`,
          ),
          checkExpression(
            'Generation_prompt_length_3078530e',
            sql`prompt IS NULL OR char_length(prompt) BETWEEN 1 AND 4000`,
          ),
          checkExpression(
            'Generation_queued_not_started_e14ab5d5',
            sql`status <> 'queued' OR "startedAt" IS NULL`,
          ),
          checkExpression(
            'Generation_status_check_d0e38641',
            sql`"status" IN ('queued', 'running', 'succeeded', 'failed')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Message',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('chatId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('idempotencyKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('photoAssetId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('sourceAssetId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('text', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Message_action_check_25aff48d',
            sql`"action" IN ('generate', 'edit', 'background', 'remove')`,
          ),
          checkExpression(
            'Message_source_matches_action_ba9a20ac',
            sql`(action = 'generate') = ("sourceAssetId" IS NULL)`,
          ),
          checkExpression(
            'Message_text_length_0b4a07c2',
            sql`text IS NULL OR char_length(text) BETWEEN 1 AND 500`,
          ),
          checkExpression(
            'Message_text_required_b7f086d0',
            sql`action NOT IN ('generate', 'edit') OR text IS NOT NULL`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'UsageMonth',
        columns: [
          col('month', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('used', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['userId', 'month']),
          checkExpression(
            'UsageMonth_first_day_2d8231ea',
            sql`month = date_trunc('month', month)::date`,
          ),
          checkExpression('UsageMonth_used_nonnegative_d36d1cc4', sql`used >= 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'User',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deletedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_cloudinaryAssetId_key',
        columns: ['cloudinaryAssetId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_generationId_key',
        columns: ['generationId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_id_chatId_key',
        columns: ['id', 'chatId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_publicId_key',
        columns: ['publicId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Chat',
        constraint: 'Chat_id_userId_key',
        columns: ['id', 'userId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Generation',
        constraint: 'Generation_providerTaskId_key',
        columns: ['providerTaskId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Generation',
        constraint: 'Generation_userId_idempotencyKey_key',
        columns: ['userId', 'idempotencyKey'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Message',
        constraint: 'Message_userId_idempotencyKey_key',
        columns: ['userId', 'idempotencyKey'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Asset',
        index: 'Asset_chatId_userId_idx_78a5fc80',
        columns: ['chatId', 'userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Asset',
        index: 'Asset_parentId_idx_6a68f597',
        columns: ['parentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Chat',
        index: 'Chat_selectedAssetId_id_idx_ec52ee4b',
        columns: ['selectedAssetId', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Chat',
        index: 'Chat_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Chat',
        index: 'Chat_userId_updatedAt_idx_250a33c8',
        columns: ['userId', { name: 'updatedAt', direction: 'desc' }],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_chatId_userId_idx_78a5fc80',
        columns: ['chatId', 'userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_live_51a3facb',
        columns: ['createdAt'],
        extras: { where: sql`status IN ('queued', 'running')` },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_messageId_idx_3cdded8d',
        columns: ['messageId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_one_rendition_0010dce2',
        columns: ['sourceAssetId', 'action'],
        extras: {
          where: sql`action IN ('fill', 'upscale') AND status IN ('queued', 'running', 'succeeded')`,
          unique: true,
        },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_sourceAssetId_chatId_idx_641bf39c',
        columns: ['sourceAssetId', 'chatId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'Generation_userId_usageMonth_idx_063e73be',
        columns: ['userId', 'usageMonth'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Message',
        index: 'Message_chatId_createdAt_idx_71a5d35d',
        columns: ['chatId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Message',
        index: 'Message_chatId_userId_idx_78a5fc80',
        columns: ['chatId', 'userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Message',
        index: 'Message_photoAssetId_chatId_idx_52488908',
        columns: ['photoAssetId', 'chatId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Message',
        index: 'Message_sourceAssetId_chatId_idx_641bf39c',
        columns: ['sourceAssetId', 'chatId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'UsageMonth',
        index: 'UsageMonth_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Asset',
        foreignKey: {
          name: 'Asset_chatId_userId_fkey',
          columns: ['chatId', 'userId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'userId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Asset',
        foreignKey: {
          name: 'Asset_parentId_fkey',
          columns: ['parentId'],
          references: { schema: 'public', table: 'Asset', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Asset',
        foreignKey: {
          name: 'Asset_generationId_fkey',
          columns: ['generationId'],
          references: { schema: 'public', table: 'Generation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Chat',
        foreignKey: {
          name: 'Chat_selectedAssetId_id_fkey',
          columns: ['selectedAssetId', 'id'],
          references: { schema: 'public', table: 'Asset', columns: ['id', 'chatId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Chat',
        foreignKey: {
          name: 'Chat_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_chatId_userId_fkey',
          columns: ['chatId', 'userId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'userId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_messageId_fkey',
          columns: ['messageId'],
          references: { schema: 'public', table: 'Message', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_sourceAssetId_chatId_fkey',
          columns: ['sourceAssetId', 'chatId'],
          references: { schema: 'public', table: 'Asset', columns: ['id', 'chatId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_userId_usageMonth_fkey',
          columns: ['userId', 'usageMonth'],
          references: { schema: 'public', table: 'UsageMonth', columns: ['userId', 'month'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_chatId_userId_fkey',
          columns: ['chatId', 'userId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'userId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_photoAssetId_chatId_fkey',
          columns: ['photoAssetId', 'chatId'],
          references: { schema: 'public', table: 'Asset', columns: ['id', 'chatId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_sourceAssetId_chatId_fkey',
          columns: ['sourceAssetId', 'chatId'],
          references: { schema: 'public', table: 'Asset', columns: ['id', 'chatId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'UsageMonth',
        foreignKey: {
          name: 'UsageMonth_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
