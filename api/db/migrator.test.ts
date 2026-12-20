import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { migrations } from '../migrations/index.js'
import { createBlankDatabase } from '../tests/database.js'
import type { IsolatedDatabase } from '../types/tests.js'
import { createMigrator, logMigrationEvent } from './migrator.js'

const migrationsDirectory = fileURLToPath(
  new URL('../migrations/', import.meta.url),
)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('migration registry', () => {
  it('registers every migration file once, in file name order', () => {
    const migrationFileNames = readdirSync(migrationsDirectory)
      .filter((fileName) => /^\d{4}-.+\.ts$/.test(fileName))
      .filter((fileName) => !fileName.endsWith('.test.ts'))
      .map((fileName) => fileName.replace(/\.ts$/, ''))
      .sort()

    expect(migrations.map((migration) => migration.name)).toEqual(
      migrationFileNames,
    )
  })
})

describe('logMigrationEvent', () => {
  function captureStdout(): string[] {
    const lines: string[] = []
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
      lines.push(String(chunk))
      return true
    })
    return lines
  }

  it('prefixes the Umzug event and keeps the other fields', () => {
    const lines = captureStdout()

    logMigrationEvent('info', { event: 'migrated', name: '0001-x' })

    expect(JSON.parse(lines[0] ?? '')).toEqual(
      expect.objectContaining({
        level: 'info',
        event: 'migration_migrated',
        name: '0001-x',
      }),
    )
  })

  it('falls back to a generic event without an Umzug event', () => {
    const lines = captureStdout()

    logMigrationEvent('info', { message: 'applied 1 migrations.' })

    expect(JSON.parse(lines[0] ?? '')).toEqual(
      expect.objectContaining({
        event: 'migration',
        message: 'applied 1 migrations.',
      }),
    )
  })
})

describe('createMigrator', () => {
  let database: IsolatedDatabase

  beforeAll(async () => {
    database = await createBlankDatabase()
  })

  afterAll(async () => {
    await database.drop()
  })

  async function isExtensionInstalled(extension: string): Promise<boolean> {
    const [rows] = await database.sequelize.query(
      'SELECT 1 FROM pg_extension WHERE extname = :extension',
      { replacements: { extension } },
    )
    return rows.length === 1
  }

  async function listTables(): Promise<string[]> {
    const [rows] = await database.sequelize.query(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'schema_migrations' ORDER BY tablename COLLATE \"C\"",
    )
    return rows.flatMap((row) =>
      typeof row === 'object' &&
      row !== null &&
      'tablename' in row &&
      typeof row.tablename === 'string'
        ? [row.tablename]
        : [],
    )
  }

  it('applies then reverts every migration', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    const migrator = createMigrator(database.sequelize)

    await migrator.up()

    expect((await migrator.executed()).map(({ name }) => name)).toEqual(
      migrations.map(({ name }) => name),
    )
    expect(await isExtensionInstalled('citext')).toBe(true)
    expect(await isExtensionInstalled('unaccent')).toBe(true)
    expect(await listTables()).toEqual([
      'account_statements',
      'accounts',
      'alert_episodes',
      'budget_categories',
      'budget_month_overrides',
      'budgets',
      'categories',
      'categorization_rules',
      'email_change_tokens',
      'envelope_parts',
      'envelopes',
      'import_batches',
      'import_mappings',
      'import_rows',
      'interest_rates',
      'invitations',
      'notification_preferences',
      'notifications',
      'password_reset_tokens',
      'payment_methods',
      'push_subscriptions',
      'regulated_caps',
      'schedule_occurrences',
      'schedule_tags',
      'schedules',
      'sessions',
      'tags',
      'transaction_tags',
      'transactions',
      'users',
      'valuations',
      'webauthn_credentials',
    ])

    await migrator.down({ to: 0 })

    expect(await migrator.executed()).toEqual([])
    expect(await isExtensionInstalled('citext')).toBe(false)
    expect(await isExtensionInstalled('unaccent')).toBe(false)
    expect(await listTables()).toEqual([])
  })
})

describe('0008-add-system-categories', () => {
  let database: IsolatedDatabase

  beforeAll(async () => {
    database = await createBlankDatabase()
  })

  afterAll(async () => {
    await database.drop()
  })

  it('gives every existing user the system categories in its locale (CAT-08)', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    const migrator = createMigrator(database.sequelize)
    await migrator.up({ to: '0007-create-categories' })
    await database.sequelize.query(
      `INSERT INTO users (email, password_hash, role, locale)
       VALUES ('en@example.org', 'hash', 'user', 'en'),
              ('fr@example.org', 'hash', 'user', 'fr')`,
    )

    await migrator.up()

    const [rows] = await database.sequelize.query(
      `SELECT users.email, kind, name, is_system, parent_id, expense_group
       FROM categories JOIN users ON users.id = categories.user_id
       ORDER BY users.email, categories.sort_order`,
    )
    expect(rows).toEqual([
      {
        email: 'en@example.org',
        kind: 'income',
        name: 'Interest',
        is_system: true,
        parent_id: null,
        expense_group: null,
      },
      {
        email: 'en@example.org',
        kind: 'adjustment',
        name: 'Adjustment',
        is_system: true,
        parent_id: null,
        expense_group: null,
      },
      {
        email: 'fr@example.org',
        kind: 'income',
        name: 'Intérêts',
        is_system: true,
        parent_id: null,
        expense_group: null,
      },
      {
        email: 'fr@example.org',
        kind: 'adjustment',
        name: 'Ajustement',
        is_system: true,
        parent_id: null,
        expense_group: null,
      },
    ])
  })

  it('allows one system category per kind and no user-defined adjustment', async () => {
    const insert = (kind: string, name: string, isSystem: boolean) =>
      database.sequelize.query(
        `INSERT INTO categories (user_id, kind, name, is_system)
         SELECT id, $1, $2, $3 FROM users WHERE email = 'fr@example.org'`,
        { bind: [kind, name, isSystem] },
      )

    await expect(insert('adjustment', 'Correction', true)).rejects.toThrow()
    await expect(insert('adjustment', 'Correction', false)).rejects.toThrow()
    await expect(insert('expense', 'Système', true)).rejects.toThrow()
    await expect(insert('income', 'Dividendes', false)).resolves.toBeDefined()
  })
})

describe('0032-rename-to-budgets', () => {
  const renamedTables = [
    'budget_categories',
    'budget_month_overrides',
    'budgets',
  ]
  let database: IsolatedDatabase

  beforeAll(async () => {
    database = await createBlankDatabase()
  })

  afterAll(async () => {
    await database.drop()
  })

  async function listNames(query: string): Promise<string[]> {
    const [rows] = await database.sequelize.query(query)
    return rows.flatMap((row) =>
      typeof row === 'object' &&
      row !== null &&
      'name' in row &&
      typeof row.name === 'string'
        ? [row.name]
        : [],
    )
  }

  function listObjectNames(): Promise<string[]> {
    return listNames(
      `SELECT relname AS name FROM pg_class
       WHERE relnamespace = 'public'::regnamespace
       UNION
       SELECT conname FROM pg_constraint
       WHERE connamespace = 'public'::regnamespace
       UNION
       SELECT relname || '.' || attname FROM pg_attribute
       JOIN pg_class ON pg_class.oid = attrelid
       WHERE relnamespace = 'public'::regnamespace AND NOT attisdropped
       ORDER BY name`,
    )
  }

  async function readBudgets(): Promise<unknown[]> {
    const [rows] = await database.sequelize.query(
      `SELECT budgets.id, budgets.label, budgets.monthly_amount_cents,
              categories.name AS category, overrides.month::text,
              overrides.amount_cents
       FROM budgets
       JOIN budget_categories links ON links.budget_id = budgets.id
       JOIN categories ON categories.id = links.category_id
       JOIN budget_month_overrides overrides
         ON overrides.budget_id = budgets.id`,
    )
    return rows
  }

  it('renames every object and keeps the data, both ways', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    const migrator = createMigrator(database.sequelize)
    await migrator.up({ to: '0032-rename-to-budgets' })
    await database.sequelize.query(
      `WITH owner AS (
         INSERT INTO users (email, password_hash, role, locale)
         VALUES ('fr@example.org', 'hash', 'user', 'fr') RETURNING id
       ), account AS (
         INSERT INTO accounts
           (user_id, name, nature, usage, initial_balance_cents,
            initial_balance_date)
         SELECT id, 'Courant', 'current_account', 'current', 0,
                '2026-11-01'
         FROM owner RETURNING id, user_id
       ), category AS (
         INSERT INTO categories (user_id, kind, name, expense_group)
         SELECT id, 'expense', 'Courses', 'needs' FROM owner
         RETURNING id, user_id
       ), budget AS (
         INSERT INTO budgets (user_id, label, monthly_amount_cents, account_id)
         SELECT user_id, 'Courses', 30000, id FROM account
         RETURNING id, user_id
       ), link AS (
         INSERT INTO budget_categories (user_id, budget_id, category_id)
         SELECT budget.user_id, budget.id, category.id FROM budget, category
       )
       INSERT INTO budget_month_overrides (budget_id, month, amount_cents)
       SELECT id, '2026-12-01', 45000 FROM budget`,
    )
    const renamedNames = await listObjectNames()
    const budgets = await readBudgets()
    expect(budgets).toEqual([
      expect.objectContaining({
        label: 'Courses',
        category: 'Courses',
        month: '2026-12-01',
      }),
    ])

    await migrator.down({ to: '0032-rename-to-budgets' })

    const originalNames = await listObjectNames()
    expect(originalNames).toHaveLength(renamedNames.length)
    expect(originalNames.filter((name) => name.includes('budget'))).toEqual([])

    await migrator.up({ to: '0032-rename-to-budgets' })

    expect(await listObjectNames()).toEqual(renamedNames)
    expect(await readBudgets()).toEqual(budgets)
  })

  it('names the constraints and indexes after the renamed tables', async () => {
    const quotedTables = renamedTables.map((table) => `'${table}'`).join(', ')

    expect(
      await listNames(
        `SELECT conname AS name FROM pg_constraint
         WHERE conrelid::regclass::text IN (${quotedTables})
           AND NOT starts_with(conname, conrelid::regclass::text)
         UNION
         SELECT indexname FROM pg_indexes
         WHERE tablename IN (${quotedTables})
           AND NOT starts_with(indexname, tablename)`,
      ),
    ).toEqual([])
    expect(
      await listNames(
        `SELECT conname AS name FROM pg_constraint
         WHERE conrelid = 'budget_categories'::regclass AND contype = 'f'
         ORDER BY conname`,
      ),
    ).toEqual([
      'budget_categories_budget_same_user_fkey',
      'budget_categories_category_same_user_fkey',
      'budget_categories_user_id_fkey',
    ])
  })
})
