import type { QueryInterface } from 'sequelize'

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(`
    ALTER TABLE accounts ADD COLUMN icon text
      CONSTRAINT accounts_icon_check CHECK (
        icon IS NULL OR (
          icon ~ '^data:image/(webp|png);base64,' AND length(icon) <= 24000
        )
      )
  `)
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    'ALTER TABLE accounts DROP COLUMN IF EXISTS icon',
  )
}
