// A bounded language for directions in the original Q8 output space.
// Only a typed postfix program of fixed symbols and decimal strings reaches the worker.
export const maxNorm = 420
export const exampleDirection = 'perp(O - E, C)'
export const shuffleId = (id) => 'Shuffle-' + id
const decimal = /^[0-9](?:\.[0-9]{1,4})?$/
const unary = ['unit', 'roll', 'tanh']
const binary = ['perp', 'reflect']

function check(ok) {
  if (!ok) throw Error('formula')
}

export function printDirection(tokens) {
  check(Array.isArray(tokens) && tokens.length > 0 && tokens.length <= 31)
  const stack = []
  for (const token of tokens) {
    check(typeof token === 'string')
    if (['C', 'O', 'E'].includes(token) || decimal.test(token)) {
      stack.push({ text: token, vector: !decimal.test(token) })
      continue
    }
    const b = stack.pop()
    check(b)
    if (unary.includes(token) || token === 'neg') {
      check(b.vector || token === 'neg')
      stack.push({ text: token === 'neg' ? '-' + b.text : token + '(' + b.text + ')', vector: b.vector })
      continue
    }
    const a = stack.pop()
    check(a)
    if (binary.includes(token)) {
      check(a.vector && b.vector)
      stack.push({ text: token + '(' + a.text + ', ' + b.text + ')', vector: true })
    } else {
      check(token === '*' || (['+', '-'].includes(token) && a.vector === b.vector))
      stack.push({ text: '(' + a.text + ' ' + token + ' ' + b.text + ')', vector: a.vector || b.vector })
    }
  }
  check(stack.length === 1 && stack[0].vector)
  return stack[0].text
}

export function compileDirection(source) {
  check(typeof source === 'string' && source.length > 0 && source.length <= 160)
  const parts = source.match(/[A-Za-z]+|[0-9.]+|\S/g) ?? []
  check(parts.length <= 96)
  let pos = 0
  const output = []
  function atom() {
    const key = parts[pos++]
    if (key === '-') {
      atom()
      output.push('neg')
    } else if (key === '(' || unary.includes(key) || binary.includes(key)) {
      if (key !== '(') check(parts[pos++] === '(')
      expression()
      if (binary.includes(key)) {
        check(parts[pos++] === ',')
        expression()
      }
      check(parts[pos++] === ')')
      if (key !== '(') output.push(key)
    } else {
      check(['C', 'O', 'E'].includes(key) || decimal.test(key))
      output.push(key)
    }
  }
  function product() {
    atom()
    while (parts[pos] === '*') {
      pos++
      atom()
      output.push('*')
    }
  }
  function expression() {
    product()
    while (['+', '-'].includes(parts[pos])) {
      const op = parts[pos++]
      product()
      output.push(op)
    }
  }
  expression()
  check(pos === parts.length)
  printDirection(output)
  return output
}

export function validateFormula(value) {
  check(value && Object.keys(value).sort().join(' ') === 'milliNorm tokens')
  check(Number.isInteger(value.milliNorm) && value.milliNorm >= 10 && value.milliNorm <= maxNorm)
  printDirection(value.tokens)
  return value
}
export function formulaText(formula) {
  return (
    'C′ = Q8(C + ' +
    (formula.milliNorm / 1000).toFixed(3) +
    ' × unit(' +
    printDirection(formula.tokens) +
    '))'
  )
}
