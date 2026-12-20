import type { QueryInterface } from 'sequelize'

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(`
    ALTER TABLE accounts ADD COLUMN online_access_url text
      CONSTRAINT accounts_online_access_url_check CHECK (
        online_access_url IS NULL OR (
          online_access_url ~* '^https?://'
          AND length(online_access_url) <= 2048
        )
      )
  `)
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    'ALTER TABLE accounts DROP COLUMN IF EXISTS online_access_url',
  )
}
