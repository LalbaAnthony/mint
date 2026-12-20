import type { QueryInterface } from 'sequelize'

async function renameObjects(
  queryInterface: QueryInterface,
  from: string,
  to: string,
): Promise<void> {
  const tables = [`${to}s`, `${to}_categories`, `${to}_month_overrides`]
    .map((table) => `'${table}'::regclass`)
    .join(', ')
  await queryInterface.sequelize.transaction(async (transaction) => {
    await queryInterface.sequelize.query(
      `
      ALTER TABLE ${from}s RENAME TO ${to}s;
      ALTER TABLE ${from}_categories RENAME TO ${to}_categories;
      ALTER TABLE ${from}_month_overrides RENAME TO ${to}_month_overrides;
      ALTER TABLE ${to}_categories RENAME COLUMN ${from}_id TO ${to}_id;
      ALTER TABLE ${to}_month_overrides RENAME COLUMN ${from}_id TO ${to}_id;
      `,
      { transaction },
    )
    await queryInterface.sequelize.query(
      `
      DO $$
      DECLARE
        item record;
      BEGIN
        FOR item IN
          SELECT conrelid::regclass AS relation, conname AS name
          FROM pg_constraint
          WHERE conrelid IN (${tables}) AND conname LIKE '%${from}%'
        LOOP
          EXECUTE format(
            'ALTER TABLE %s RENAME CONSTRAINT %I TO %I',
            item.relation,
            item.name,
            replace(item.name, '${from}', '${to}')
          );
        END LOOP;
        FOR item IN
          SELECT index_class.relname AS name
          FROM pg_index
          JOIN pg_class index_class ON index_class.oid = pg_index.indexrelid
          WHERE pg_index.indrelid IN (${tables})
            AND index_class.relname LIKE '%${from}%'
        LOOP
          EXECUTE format(
            'ALTER INDEX %I RENAME TO %I',
            item.name,
            replace(item.name, '${from}', '${to}')
          );
        END LOOP;
        FOR item IN
          SELECT attrelid::regclass AS relation, attname AS name
          FROM pg_attribute
          JOIN pg_index ON pg_index.indexrelid = pg_attribute.attrelid
          WHERE pg_index.indrelid IN (${tables})
            AND attname LIKE '%${from}%'
        LOOP
          EXECUTE format(
            'ALTER TABLE %s RENAME COLUMN %I TO %I',
            item.relation,
            item.name,
            replace(item.name, '${from}', '${to}')
          );
        END LOOP;
      END
      $$
      `,
      { transaction },
    )
  })
}

export async function up(queryInterface: QueryInterface): Promise<void> {
  await renameObjects(queryInterface, 'envelope', 'budget')
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await renameObjects(queryInterface, 'budget', 'envelope')
}
