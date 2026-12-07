import { describe, expect, it } from 'vitest'
import { gradeLabel, scoreBeat, scoreChop, scoreDrop, scoreLevel, scoreTiming } from './qte'

describe('prep QTE scoring', () => {
  it('rewards precision and degrades smoothly', () => {
    expect(scoreTiming(0.05)).toBe(100)
    expect(scoreTiming(0.3)).toBeLessThan(100)
    expect(scoreTiming(0.3)).toBeGreaterThan(scoreTiming(0.7))
    expect(scoreTiming(Math.PI)).toBe(30)
  })

  it('scores a pour by how close it stops to the line, either side', () => {
    expect(scoreLevel(0.72, 0.72)).toBe(100)
    expect(scoreLevel(0.8, 0.72)).toBe(scoreLevel(0.64, 0.72))
    expect(scoreLevel(1, 0.72)).toBe(30)
  })

  it('treats a centred drop and an on-beat tap as perfect', () => {
    expect(scoreDrop(0)).toBe(100)
    expect(scoreDrop(0.9)).toBeLessThan(50)
    expect(scoreBeat(-0.02)).toBe(100)
    expect(gradeLabel(scoreBeat(0.5))).toBe('Miss')
  })

  it('scores fruit chops cleanly and fails off-mark cuts below 50', () => {
    expect(scoreChop(0)).toBe(100)
    expect(scoreChop(0.25)).toBe(80)
    expect(scoreChop(0.75)).toBeLessThan(50)
    expect(gradeLabel(scoreChop(0.8))).toBe('Miss')
  })
})
