import type { QueryInterface } from 'sequelize'

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.transaction(async (transaction) => {
    await queryInterface.sequelize.query(
      `
      CREATE TABLE envelopes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        label text NOT NULL CONSTRAINT envelopes_label_check
          CHECK (length(btrim(label)) > 0),
        target_cents bigint NOT NULL CONSTRAINT envelopes_target_cents_check
          CHECK (target_cents > 0),
        target_date date,
        note text CONSTRAINT envelopes_note_check
          CHECK (note IS NULL OR length(note) <= 1000),
        archived_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT envelopes_id_user_id_key UNIQUE (id, user_id)
      );
      CREATE INDEX envelopes_user_id_idx ON envelopes (user_id);
      CREATE TABLE envelope_parts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        envelope_id uuid NOT NULL,
        account_id uuid NOT NULL,
        amount_cents bigint NOT NULL
          CONSTRAINT envelope_parts_amount_cents_check CHECK (amount_cents > 0),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT envelope_parts_envelope_same_user_fkey
          FOREIGN KEY (envelope_id, user_id) REFERENCES envelopes (id, user_id)
          ON DELETE CASCADE,
        CONSTRAINT envelope_parts_account_same_user_fkey
          FOREIGN KEY (account_id, user_id) REFERENCES accounts (id, user_id)
          ON DELETE CASCADE,
        CONSTRAINT envelope_parts_envelope_account_key
          UNIQUE (envelope_id, account_id)
      );
      CREATE INDEX envelope_parts_account_id_idx ON envelope_parts (account_id);
      `,
      { transaction },
    )
  })
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    'DROP TABLE IF EXISTS envelope_parts; DROP TABLE IF EXISTS envelopes',
  )
}
