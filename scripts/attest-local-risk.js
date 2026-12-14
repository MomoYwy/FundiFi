import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Contract, JsonRpcProvider, getAddress, isAddress, keccak256, parseEther, randomBytes, toUtf8Bytes } from 'ethers'
import { assertLocalHardhat } from './seed-local-demo.js'

const RPC_URL = 'http://127.0.0.1:18545'
const PENDING_RISK = (1n << 64n) - 1n

export function parseArguments(args) {
  if (args.length !== 3) throw new Error('Usage: node scripts\\attest-local-risk.js <escrow-address> <loan-id> <score>')
  const [address, id, score] = args
  if (!isAddress(address)) throw new Error('Invalid escrow address.')
  if (!/^[1-9]\d*$/.test(id)) throw new Error('Loan ID must be a positive integer.')
  if (!/^(?:0(?:\.\d{1,18})?|1(?:\.0{1,18})?)$/.test(score)) throw new Error('Score must be between 0 and 1, with at most 18 decimal places.')
  return { address: getAddress(address), id: BigInt(id), score: parseEther(score) }
}

export async function attest(provider, args) {
  const { address, id, score } = parseArguments(args)
  await assertLocalHardhat(provider)
  if (await provider.getCode(address) === '0x') throw new Error('No contract is deployed at the supplied address.')
  const artifact = JSON.parse(await readFile(new URL('../artifacts/contracts/P2PLendingEscrow.sol/P2PLendingEscrow.json', import.meta.url), 'utf8'))
  const oracle = await provider.getSigner(0)
  const escrow = new Contract(address, artifact.abi, oracle)
  if (!await escrow.hasRole(await escrow.RISK_ORACLE_ROLE(), await oracle.getAddress())) throw new Error('Local account 0 does not hold the oracle role on this contract.')
  if (id > await escrow.loanCount()) throw new Error('Loan ID does not exist.')
  const loan = await escrow.loans(id)
  if (loan.state !== 0n || loan.riskScore !== PENDING_RISK) throw new Error('Loan must be requested and awaiting an oracle assessment.')
  const salt = Buffer.from(randomBytes(32)).toString('hex')
  const commitment = keccak256(toUtf8Bytes(JSON.stringify({
    kind: 'local-demo-only', chainId: 31337, escrow: address, loanId: id.toString(), score: score.toString(), salt,
  })))
  const tx = await escrow.submitRiskAssessment(id, score, commitment)
  const receipt = await tx.wait()
  if (!receipt || receipt.status !== 1) throw new Error(`Attestation transaction failed: ${tx.hash}`)
  return { hash: tx.hash, commitment }
}

async function main() {
  const args = process.argv.slice(2)
  parseArguments(args)
  const provider = new JsonRpcProvider(RPC_URL, undefined, { cacheTimeout: -1 })
  try {
    const result = await attest(provider, args)
    console.log(`Local attestation transaction: ${result.hash}\nDemo commitment: ${result.commitment}`)
    console.log('Demo only: this does not authenticate the score or establish approval.')
  } finally { provider.destroy() }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(`Local attestation failed: ${error.message}`); process.exitCode = 1 })
}
