import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { expect } from 'chai'

const execFileAsync = promisify(execFile)
const launcher = fileURLToPath(new URL('../scripts/start-local-demo.js', import.meta.url))

describe('local demo launcher', () => {
  it('rejects unknown and repeated options before starting services', async () => {
    for (const args of [['--unknown'], ['--open', '--open']]) {
      try {
        await execFileAsync(process.execPath, [launcher, ...args])
        expect.fail('Expected launcher to reject options')
      } catch (error) {
        expect(error.code).to.equal(1)
        expect(error.stderr).to.include('Usage: node scripts/start-local-demo.js [--open]')
      }
    }
  })
})
