import type { BudgetModel } from './models.js'

export type BudgetSnapshot = {
  budget: BudgetModel
  categoryIds: string[]
}
