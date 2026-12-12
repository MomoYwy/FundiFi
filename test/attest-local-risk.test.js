import { expect } from 'chai'
import { parseArguments, attest } from '../scripts/attest-local-risk.js'

const address = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'

describe('local attestation input and safety', () => {
  it('accepts inclusive scores and exact decimal precision', () => {
    expect(parseArguments([address, '1', '0']).score).to.equal(0n)
    expect(parseArguments([address, '42', '1.000']).score).to.equal(10n ** 18n)
    expect(parseArguments([address, '42', '0.000000000000000001']).score).to.equal(1n)
  })

  it('rejects invalid addresses, ids, and scores', () => {
    for (const args of [
      [], ['bad', '1', '0.1'], [address, '0', '0.1'], [address, '-1', '0.1'],
      [address, '1', '1.01'], [address, '1', '-0.1'], [address, '1', 'NaN'],
      [address, '1', '0.0000000000000000001'], [address, '1', '0.1', 'extra'],
    ]) expect(() => parseArguments(args)).to.throw()
  })

  it('refuses another network before any signing or contract call', async () => {
    const calls = []
    const provider = { async send(method) { calls.push(method); return '0x1' } }
    try { await attest(provider, [address, '1', '0.1']); expect.fail('Expected rejection') }
    catch (error) { expect(error.message).to.include('chain ID 31337') }
    expect(calls).to.deep.equal(['eth_chainId'])
  })
})
