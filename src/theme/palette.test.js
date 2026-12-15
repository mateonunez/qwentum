import test from 'node:test'
import assert from 'node:assert/strict'
import { themeValue } from './palette.js'

test('legacy colors retain alpha, dark values and explicit theme choices', () => {
  const gradient = themeValue('linear-gradient(#12151d, #BDF98240)')
  assert.equal(gradient, 'linear-gradient(light-dark(#ffffff, #12151d), light-dark(#14653c40, #BDF98240))')
  for (const value of [gradient, 'url(#fff)', '"white"', 'var(--lime)', '#123456']) {
    assert.equal(themeValue(value), value)
  }
})
