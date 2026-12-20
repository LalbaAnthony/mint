import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  envelopeListResponseSchema,
  envelopeSchema,
} from '@mint/shared/schemas/envelopes'
import { searchResponseSchema } from '@mint/shared/schemas/search'
import type { EnvelopePartRequest } from '@mint/shared/types/envelopes'
import { createTestContext } from '../tests/context.js'
import {
  createAccount,
  createOperation,
  readId,
  signedInClient,
} from '../tests/fixtures.js'
import type { TestClient, TestContext } from '../types/tests.js'

let context: TestContext

beforeAll(async () => {
  context = await createTestContext({ now: new Date('2026-11-11T10:00:00Z') })
})

afterAll(async () => {
  await context.close()
})

function client(): Promise<TestClient> {
  return signedInClient(context, 'envelopes')
}

function livretA(user: TestClient, initialBalanceCents = 1_200_000) {
  return createAccount(user, {
    name: 'Livret A',
    nature: 'regulated_savings',
    regulatedProduct: 'livret_a',
    usage: 'savings',
    initialBalanceCents,
  })
}

function ldds(user: TestClient, initialBalanceCents = 250_000) {
  return createAccount(user, {
    name: 'LDDS',
    nature: 'regulated_savings',
    regulatedProduct: 'ldds',
    usage: 'savings',
    initialBalanceCents,
  })
}

function envelopeBody(parts: EnvelopePartRequest[], overrides: object = {}) {
  return {
    label: 'Voiture',
    targetCents: 1_500_000,
    targetDate: '2027-06-20',
    note: null,
    parts,
    ...overrides,
  }
}

async function createEnvelope(
  user: TestClient,
  parts: EnvelopePartRequest[],
  overrides: object = {},
): Promise<string> {
  const response = await user.post('/envelopes', envelopeBody(parts, overrides))
  expect(response.status).toBe(201)
  return readId(response.body)
}

async function list(user: TestClient) {
  const response = await user.get('/envelopes')
  expect(response.status).toBe(200)
  return envelopeListResponseSchema.parse(response.body)
}

function exceeds(index: number) {
  return {
    error: 'validation_failed',
    issues: [
      { path: ['parts', index, 'amountCents'], message: 'exceeds_available' },
    ],
  }
}

describe('US-21 preparing the purchase of a car (ENL-01 to ENL-06)', () => {
  it('reserves 5 000 EUR on two savings accounts and asks 1 250.00 EUR per month over 8 months', async () => {
    const user = await client()
    const livret = await livretA(user)
    const lddsId = await ldds(user)

    const response = await user.post(
      '/envelopes',
      envelopeBody([
        { accountId: livret, amountCents: 300_000 },
        { accountId: lddsId, amountCents: 200_000 },
      ]),
    )

    expect(response.status).toBe(201)
    expect(envelopeSchema.parse(response.body)).toEqual(
      expect.objectContaining({
        label: 'Voiture',
        targetCents: 1_500_000,
        targetDate: '2027-06-20',
        note: null,
        archivedAt: null,
        parts: [
          { accountId: livret, amountCents: 300_000 },
          { accountId: lddsId, amountCents: 200_000 },
        ],
      }),
    )
    const view = await list(user)
    expect(view.today).toBe('2026-11-11')
    expect(view.lines.map((line) => line.status)).toEqual([
      {
        reservedCents: 500_000,
        remainingCents: 1_000_000,
        excessCents: 0,
        reached: false,
        overdue: false,
        months: 8,
        monthlyEffortCents: 125_000,
      },
    ])
    expect(view.totals).toEqual({
      targetCents: 1_500_000,
      reservedCents: 500_000,
      remainingCents: 1_000_000,
      monthlyEffortCents: 125_000,
    })
    expect(view.archived).toEqual([])
    expect(view.accounts).toEqual([
      {
        accountId: livret,
        usage: 'savings',
        currentBalanceCents: 1_200_000,
        reservedCents: 300_000,
      },
      {
        accountId: lddsId,
        usage: 'savings',
        currentBalanceCents: 250_000,
        reservedCents: 200_000,
      },
    ])
  })

  it('asks 1 428.58 EUR per month over 7 months for a target on 10 June 2027', async () => {
    const user = await client()
    const livret = await livretA(user)
    await createEnvelope(user, [{ accountId: livret, amountCents: 500_000 }], {
      targetDate: '2027-06-10',
    })

    const [line] = (await list(user)).lines

    expect(line?.status).toEqual(
      expect.objectContaining({ months: 7, monthlyEffortCents: 142_858 }),
    )
  })

  it('refuses a LDDS part of 2 600 EUR and stores nothing', async () => {
    const user = await client()
    const livret = await livretA(user)
    const lddsId = await ldds(user)

    const response = await user.post(
      '/envelopes',
      envelopeBody([
        { accountId: livret, amountCents: 300_000 },
        { accountId: lddsId, amountCents: 260_000 },
      ]),
    )

    expect(response.status).toBe(400)
    expect(response.body).toEqual(exceeds(1))
    expect((await list(user)).lines).toEqual([])
  })

  it('counts the parts of the other active envelopes: 600 EUR on the LDDS is refused, 500 EUR accepted', async () => {
    const user = await client()
    const livret = await livretA(user)
    const lddsId = await ldds(user)
    await createEnvelope(user, [
      { accountId: livret, amountCents: 300_000 },
      { accountId: lddsId, amountCents: 200_000 },
    ])
    const television = (amountCents: number) =>
      envelopeBody([{ accountId: lddsId, amountCents }], {
        label: 'Télévision',
        targetCents: 80_000,
        targetDate: null,
      })

    const refused = await user.post('/envelopes', television(60_000))
    const accepted = await user.post('/envelopes', television(50_000))

    expect(refused.status).toBe(400)
    expect(refused.body).toEqual(exceeds(0))
    expect(accepted.status).toBe(201)
    expect(
      (await list(user)).accounts.find((item) => item.accountId === lddsId),
    ).toEqual(
      expect.objectContaining({
        currentBalanceCents: 250_000,
        reservedCents: 250_000,
      }),
    )
  })

  it('checks every part again on each save, even when only the label changes', async () => {
    const user = await client()
    const lddsId = await ldds(user)
    const envelopeId = await createEnvelope(user, [
      { accountId: lddsId, amountCents: 200_000 },
    ])
    await createOperation(user, lddsId, {
      date: '2026-11-10',
      amountCents: -100_000,
    })

    const renamed = await user.patch(`/envelopes/${envelopeId}`, {
      label: 'Voiture neuve',
    })
    const reduced = await user.patch(`/envelopes/${envelopeId}`, {
      label: 'Voiture neuve',
      parts: [{ accountId: lddsId, amountCents: 150_000 }],
    })

    expect(renamed.status).toBe(400)
    expect(renamed.body).toEqual(exceeds(0))
    expect(reduced.status).toBe(200)
    expect(reduced.body).toEqual(
      expect.objectContaining({
        label: 'Voiture neuve',
        parts: [{ accountId: lddsId, amountCents: 150_000 }],
      }),
    )
  })

  it('ignores a balance drop after the save', async () => {
    const user = await client()
    const lddsId = await ldds(user)
    await createEnvelope(user, [{ accountId: lddsId, amountCents: 200_000 }])

    await createOperation(user, lddsId, {
      date: '2026-11-10',
      amountCents: -100_000,
    })

    expect((await list(user)).lines[0]?.envelope.parts).toEqual([
      { accountId: lddsId, amountCents: 200_000 },
    ])
  })

  it('ignores operations dated after today in the current balance', async () => {
    const user = await client()
    const lddsId = await ldds(user)
    await createOperation(user, lddsId, {
      date: '2026-11-20',
      amountCents: 100_000,
    })

    const response = await user.post(
      '/envelopes',
      envelopeBody([{ accountId: lddsId, amountCents: 250_001 }]),
    )

    expect(response.status).toBe(400)
    expect(response.body).toEqual(exceeds(0))
  })

  it('uses the reference balance of an investment account', async () => {
    const user = await client()
    const pea = await createAccount(user, {
      name: 'PEA',
      nature: 'securities_account',
      usage: 'investment',
      initialBalanceCents: 100_000,
    })
    expect(
      (
        await user.post(`/accounts/${pea}/valuations`, {
          date: '2026-11-10',
          valueCents: 150_000,
        })
      ).status,
    ).toBe(201)

    const above = await user.post(
      '/envelopes',
      envelopeBody([{ accountId: pea, amountCents: 150_001 }]),
    )
    const equal = await user.post(
      '/envelopes',
      envelopeBody([{ accountId: pea, amountCents: 150_000 }]),
    )

    expect(above.status).toBe(400)
    expect(equal.status).toBe(201)
  })
})

describe('ENL-01 envelope fields and parts', () => {
  it('returns the parts in the order of the accounts, whatever the order sent', async () => {
    const user = await client()
    const livret = await livretA(user)
    const lddsId = await ldds(user)

    const response = await user.post(
      '/envelopes',
      envelopeBody([
        { accountId: lddsId, amountCents: 200_000 },
        { accountId: livret, amountCents: 300_000 },
      ]),
    )

    const expectedParts = [
      { accountId: livret, amountCents: 300_000 },
      { accountId: lddsId, amountCents: 200_000 },
    ]
    expect(envelopeSchema.parse(response.body).parts).toEqual(expectedParts)
    const [line] = (await list(user)).lines
    expect(line?.envelope.parts).toEqual(expectedParts)
  })

  it('accepts an envelope without part, date or note', async () => {
    const user = await client()

    const response = await user.post(
      '/envelopes',
      envelopeBody([], { targetDate: null, note: '  ' }),
    )

    expect(response.status).toBe(201)
    expect(response.body).toEqual(
      expect.objectContaining({ targetDate: null, note: null, parts: [] }),
    )
  })

  it('validates the label, the target, the note and the parts', async () => {
    const user = await client()
    const livret = await livretA(user)

    const response = await user.post('/envelopes', {
      label: ' ',
      targetCents: 0,
      targetDate: null,
      note: 'x'.repeat(1_001),
      parts: [
        { accountId: livret, amountCents: 0 },
        { accountId: livret, amountCents: 100 },
      ],
    })

    expect(response.status).toBe(400)
    expect(response.body.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: ['label'] }),
        expect.objectContaining({ path: ['targetCents'] }),
        expect.objectContaining({ path: ['note'] }),
        { path: ['parts', 0, 'amountCents'], message: 'amount_not_positive' },
        { path: ['parts', 1, 'accountId'], message: 'duplicate' },
      ]),
    )
  })

  it('refuses a current account and an archived account, and an unknown account with 404', async () => {
    const user = await client()
    const current = await createAccount(user)
    const archived = await livretA(user)
    expect((await user.post(`/accounts/${archived}/archive`)).status).toBe(200)

    const response = await user.post(
      '/envelopes',
      envelopeBody([
        { accountId: current, amountCents: 100 },
        { accountId: archived, amountCents: 100 },
      ]),
    )
    const unknown = await user.post(
      '/envelopes',
      envelopeBody([
        {
          accountId: '00000000-0000-4000-8000-000000000000',
          amountCents: 100,
        },
      ]),
    )

    expect(response.status).toBe(400)
    expect(response.body).toEqual({
      error: 'validation_failed',
      issues: [
        { path: ['parts', 0, 'accountId'], message: 'account_not_eligible' },
        { path: ['parts', 1, 'accountId'], message: 'account_not_eligible' },
      ],
    })
    expect(unknown.status).toBe(404)
  })

  it('lists only eligible accounts with their available amount', async () => {
    const user = await client()
    await createAccount(user)
    const emergency = await createAccount(user, {
      name: 'Précaution',
      nature: 'regulated_savings',
      regulatedProduct: 'livret_a',
      usage: 'emergency',
      initialBalanceCents: 300_000,
    })

    expect((await list(user)).accounts).toEqual([
      {
        accountId: emergency,
        usage: 'emergency',
        currentBalanceCents: 300_000,
        reservedCents: 0,
      },
    ])
  })
})

describe('ENL-04 to ENL-06 status, order and totals', () => {
  it('orders by target date, undated last, then by label, and reports reached and overdue targets', async () => {
    const user = await client()
    const livret = await livretA(user)
    await createEnvelope(user, [], { label: 'Vélo', targetDate: null })
    await createEnvelope(user, [], {
      label: 'Canapé',
      targetCents: 100_000,
      targetDate: '2026-10-01',
    })
    await createEnvelope(user, [{ accountId: livret, amountCents: 60_000 }], {
      label: 'Écran',
      targetCents: 50_000,
      targetDate: '2027-01-10',
    })
    await createEnvelope(user, [], { label: 'Abri', targetDate: null })

    const view = await list(user)

    expect(view.lines.map((line) => line.envelope.label)).toEqual([
      'Canapé',
      'Écran',
      'Abri',
      'Vélo',
    ])
    expect(view.lines[0]?.status).toEqual(
      expect.objectContaining({
        overdue: true,
        months: null,
        monthlyEffortCents: null,
      }),
    )
    expect(view.lines[1]?.status).toEqual(
      expect.objectContaining({
        reached: true,
        remainingCents: 0,
        excessCents: 10_000,
        monthlyEffortCents: null,
      }),
    )
    expect(view.totals).toEqual({
      targetCents: 3_150_000,
      reservedCents: 60_000,
      remainingCents: 3_100_000,
      monthlyEffortCents: 0,
    })
  })
})

describe('ENL-07 archiving, restoring and deleting an envelope', () => {
  it('archives without parts, keeps the fields, restores without parts and deletes', async () => {
    const user = await client()
    const livret = await livretA(user)
    const first = await createEnvelope(
      user,
      [{ accountId: livret, amountCents: 300_000 }],
      { note: 'Occasion' },
    )
    const second = await createEnvelope(user, [], { label: 'Télévision' })

    const archived = await user.post(`/envelopes/${first}/archive`)
    context.clock.advance(60_000)
    await user.post(`/envelopes/${second}/archive`)
    const again = await user.post(`/envelopes/${first}/archive`)

    expect(archived.status).toBe(200)
    expect(archived.body).toEqual(
      expect.objectContaining({
        label: 'Voiture',
        targetCents: 1_500_000,
        targetDate: '2027-06-20',
        note: 'Occasion',
        parts: [],
        archivedAt: expect.any(String),
      }),
    )
    expect(again.status).toBe(409)
    expect(again.body).toEqual({ error: 'archived' })
    const view = await list(user)
    expect(view.lines).toEqual([])
    expect(view.archived.map((envelope) => envelope.id)).toEqual([
      second,
      first,
    ])
    expect(view.accounts[0]?.reservedCents).toBe(0)

    const withParts = await user.patch(`/envelopes/${first}`, {
      parts: [{ accountId: livret, amountCents: 100 }],
    })
    const relabelled = await user.patch(`/envelopes/${first}`, {
      label: 'Voiture neuve',
    })
    expect(withParts.status).toBe(409)
    expect(withParts.body).toEqual({ error: 'archived' })
    expect(relabelled.status).toBe(200)

    const restored = await user.post(`/envelopes/${first}/restore`)
    const notArchived = await user.post(`/envelopes/${first}/restore`)
    expect(restored.status).toBe(200)
    expect(restored.body).toEqual(
      expect.objectContaining({
        label: 'Voiture neuve',
        archivedAt: null,
        parts: [],
      }),
    )
    expect(notArchived.status).toBe(409)
    expect(notArchived.body).toEqual({ error: 'not_archived' })

    expect((await user.delete(`/envelopes/${first}`)).status).toBe(204)
    expect((await user.delete(`/envelopes/${first}`)).status).toBe(404)
    expect((await list(user)).lines).toEqual([])
  })
})

describe('ENL-08 parts removed with their account', () => {
  async function envelopeOn(user: TestClient, accountId: string) {
    const envelopeId = await createEnvelope(user, [
      { accountId, amountCents: 1_000 },
    ])
    return async () =>
      (await list(user)).lines.find((line) => line.envelope.id === envelopeId)
        ?.envelope.parts
  }

  it('removes the parts of an archived account', async () => {
    const user = await client()
    const livret = await livretA(user)
    const parts = await envelopeOn(user, livret)

    expect((await user.post(`/accounts/${livret}/archive`)).status).toBe(200)

    expect(await parts()).toEqual([])
  })

  it('removes the parts of an account switched to the current usage only', async () => {
    const user = await client()
    const livret = await livretA(user)
    const lddsId = await ldds(user)
    const livretParts = await envelopeOn(user, livret)
    const lddsParts = await envelopeOn(user, lddsId)

    expect(
      (await user.patch(`/accounts/${livret}`, { usage: 'emergency' })).status,
    ).toBe(200)
    expect(
      (await user.patch(`/accounts/${lddsId}`, { usage: 'current' })).status,
    ).toBe(200)

    expect(await livretParts()).toEqual([
      { accountId: livret, amountCents: 1_000 },
    ])
    expect(await lddsParts()).toEqual([])
  })

  it('removes the parts of a deleted account', async () => {
    const user = await client()
    const livret = await livretA(user)
    const parts = await envelopeOn(user, livret)

    expect((await user.delete(`/accounts/${livret}`)).status).toBe(204)

    expect(await parts()).toEqual([])
  })
})

describe('RCH-02 to RCH-04 envelopes in the global search', () => {
  it('finds envelopes by label, note and target, archived ones last', async () => {
    const user = await client()
    const livret = await livretA(user)
    const active = await createEnvelope(
      user,
      [{ accountId: livret, amountCents: 300_000 }],
      { label: 'Voiture familiale' },
    )
    const archived = await createEnvelope(user, [], {
      label: 'Moto',
      note: 'Voiture de collection',
    })
    expect((await user.post(`/envelopes/${archived}/archive`)).status).toBe(200)
    await createEnvelope(user, [], { label: 'Vélo', targetCents: 123_456 })

    const byText = searchResponseSchema.parse(
      (await user.get('/search?q=voiture')).body,
    )
    const byAmount = searchResponseSchema.parse(
      (await user.get('/search?q=1234%2C56&amountCents=123456')).body,
    )

    expect(byText.envelopes.map((item) => item.envelope.id)).toEqual([
      active,
      archived,
    ])
    expect(byText.envelopes[0]?.status).toEqual(
      expect.objectContaining({ reservedCents: 300_000 }),
    )
    expect(byText.envelopes[1]?.status).toBeNull()
    expect(byAmount.envelopes.map((item) => item.envelope.label)).toEqual([
      'Vélo',
    ])
  })
})
