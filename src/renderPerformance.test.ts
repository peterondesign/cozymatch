import { expect, it } from 'vitest'
import { ResolutionBudget } from './renderPerformance'

it('reduces resolution under sustained overload without falling below the floor', () => {
  const budget = new ResolutionBudget(2)
  for (let i = 0; i < 1800; i++) budget.sample(28)
  expect(budget.ratio).toBeCloseTo(0.6)
})

it('keeps 60fps resolution stable and ignores isolated slow frames', () => {
  const budget = new ResolutionBudget(1)
  for (let i = 0; i < 1000; i++) budget.sample(i % 180 === 0 ? 50 : 1000 / 60)
  expect(budget.ratio).toBe(1)
})

it('recovers resolution slowly when there is sustained rendering headroom', () => {
  const budget = new ResolutionBudget(1)
  for (let i = 0; i < 600; i++) budget.sample(30)
  const low = budget.ratio
  for (let i = 0; i < 2400; i++) budget.sample(10)
  expect(budget.ratio).toBeGreaterThan(low)
  expect(budget.ratio).toBeLessThanOrEqual(1)
})

it('keeps a sharp native-resolution floor for mobile rendering', () => {
  const budget = new ResolutionBudget(1.5, 1)
  for (let i = 0; i < 1800; i++) budget.sample(28)
  expect(budget.ratio).toBe(1)
  expect(budget.maximum).toBe(1.5)
})
