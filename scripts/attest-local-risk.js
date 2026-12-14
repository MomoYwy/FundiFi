import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Contract, JsonRpcProvider, formatEther, getAddress, isAddress, parseEther } from 'ethers'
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
  const rmPerEth = await escrow.rmPerEth()
  const rmAmount = Number(formatEther(loan.principal * rmPerEth / 10n ** 18n))
  let attestation
  try {
    const response = await fetch('http://localhost:8000/create-attestation', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        wallet_address: loan.borrower,
        escrow_address: address,
        chain_id: 31337,
        loan_id: Number(id),
        requested_amount: rmAmount,
        risk_score: Number(formatEther(score)),
        approved: Number(formatEther(score)) < 0.5,
        risk_category: Number(formatEther(score)) < 0.33 ? 'LOW' : Number(formatEther(score)) < 0.66 ? 'MEDIUM' : 'HIGH',
      }),
      signal: AbortSignal.timeout(2000),
    })
    if (!response.ok) throw new Error(`Attestation API returned ${response.status}.`)
    attestation = await response.json()
  } catch (error) {
    throw new Error(`Could not create policy attestation: ${error.message}`)
  }
  if (!attestation.payload.approved) throw new Error(`Loan policy rejected the score: ${attestation.payload.risk_category}.`)
  const commitment = attestation.commitment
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
