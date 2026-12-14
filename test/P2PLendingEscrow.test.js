import { expect } from "chai";
import { network } from "hardhat";
import { beforeEach, describe, it } from "mocha";

describe("P2PLendingEscrow", function () {
  let ethers;
  let owner;
  let borrower;
  let lender;
  let escrow;

  const rmPerEth = 10_000n * 10n ** 18n;
  const principal = 100_000_000_000_000_000n;
  const annualInterestRate = 1_200n;
  const duration = 365n * 24n * 60n * 60n;
  const riskScore = 200_000_000_000_000_000n;
  const riskHash = "0x" + "11".repeat(32);

  beforeEach(async function () {
    const connection = await network.create();
    ethers = connection.ethers;
    [owner, borrower, lender] = await ethers.getSigners();

    const escrowFactory = await ethers.getContractFactory("P2PLendingEscrow");
    escrow = await escrowFactory.deploy(rmPerEth);
    await escrow.waitForDeployment();
  });

  it("funds a requested loan and repays principal plus annual interest", async function () {
    await escrow
      .connect(borrower)
      .requestLoan(principal, annualInterestRate, duration, 0);

    const loanId = await escrow.loanCount();
    await escrow
      .connect(owner)
      .submitRiskAssessment(loanId, riskScore, riskHash);

    const borrowerBalanceBefore = await ethers.provider.getBalance(
      borrower.address,
    );

    await escrow.connect(lender).fundLoan(loanId, { value: principal });

    const borrowerBalanceAfterFunding = await ethers.provider.getBalance(
      borrower.address,
    );
    expect(borrowerBalanceAfterFunding - borrowerBalanceBefore).to.equal(
      principal,
    );

    const activeLoan = await escrow.loans(loanId);
    expect(activeLoan.lender).to.equal(lender.address);
    expect(activeLoan.state).to.equal(1n);

    const amountDue = await escrow.repaymentAmount(loanId);
    expect(amountDue).to.equal(112_000_000_000_000_000n);

    const lenderBalanceBefore = await ethers.provider.getBalance(
      lender.address,
    );
    await escrow.connect(borrower).repayLoan(loanId, { value: amountDue });
    const lenderBalanceAfter = await ethers.provider.getBalance(lender.address);

    expect(lenderBalanceAfter - lenderBalanceBefore).to.equal(amountDue);
    const repaidLoan = await escrow.loans(loanId);
    expect(repaidLoan.state).to.equal(2n);
  });

  it("accepts the Tier 2 lower boundary at RM 3,001 equivalent", async function () {
    const tierTwoPrincipal = 300_100_000_000_000_000n;

    await escrow
      .connect(borrower)
      .requestLoan(tierTwoPrincipal, annualInterestRate, duration, 1);

    expect(await escrow.loanCount()).to.equal(1n);
  });

  it("rejects funding until the risk oracle submits an assessment", async function () {
    await escrow
      .connect(borrower)
      .requestLoan(principal, annualInterestRate, duration, 0);

    const loanId = await escrow.loanCount();

    await expect(
      escrow.connect(lender).fundLoan(loanId, { value: principal }),
    ).to.be.revertedWithCustomError(escrow, "RiskAssessmentPending");
  });

  it("blocks new loan requests while paused", async function () {
    await escrow.connect(owner).pause();

    await expect(
      escrow
        .connect(borrower)
        .requestLoan(principal, annualInterestRate, duration, 0),
    ).to.be.revertedWithCustomError(escrow, "EnforcedPause");
  });

  it("enforces both inclusive tier boundaries and rejects out-of-tier amounts", async function () {
    const unit = 10n ** 14n;
    for (const [rm, tier] of [[500n, 0], [3000n, 0], [3001n, 1], [15000n, 1]]) {
      await escrow.connect(borrower).requestLoan(rm * unit, 0, 86400, tier);
    }
    expect(await escrow.loanCount()).to.equal(4n);
    for (const [rm, tier] of [[499n, 0], [3001n, 0], [3000n, 1], [15001n, 1]]) {
      await expect(escrow.connect(borrower).requestLoan(rm * unit, 0, 86400, tier))
        .to.be.revertedWithCustomError(escrow, "InvalidLoanAmount");
    }
  });

  it("validates interest, duration and score boundaries", async function () {
    await escrow.connect(borrower).requestLoan(principal, 5000, 86400, 0);
    await escrow.connect(owner).submitRiskAssessment(1, 10n ** 18n, riskHash);
    await escrow.connect(borrower).requestLoan(principal, 0, 3650 * 86400, 0);
    await expect(escrow.connect(borrower).requestLoan(principal, 5001, 86400, 0))
      .to.be.revertedWithCustomError(escrow, "InvalidInterestRate");
    for (const value of [86399, 3650 * 86400 + 1]) {
      await expect(escrow.connect(borrower).requestLoan(principal, 0, value, 0))
        .to.be.revertedWithCustomError(escrow, "InvalidDuration");
    }
    await expect(escrow.connect(owner).submitRiskAssessment(2, 10n ** 18n + 1n, riskHash))
      .to.be.revertedWithCustomError(escrow, "InvalidRiskScore");
    await escrow.connect(owner).submitRiskAssessment(2, 0, riskHash);
  });

  it("allows the exchange-rate manager to refresh RM pricing and rejects stale pricing", async function () {
    await expect(escrow.connect(lender).updateExchangeRate(11_000n * 10n ** 18n))
      .to.be.revertedWithCustomError(escrow, "AccessControlUnauthorizedAccount");

    await expect(escrow.connect(owner).updateExchangeRate(0))
      .to.be.revertedWithCustomError(escrow, "InvalidExchangeRate");
    await expect(escrow.connect(owner).updateExchangeRate(11_000n * 10n ** 18n))
      .to.emit(escrow, "ExchangeRateUpdated");
    expect(await escrow.rmPerEth()).to.equal(11_000n * 10n ** 18n);

    await ethers.provider.send("evm_increaseTime", [86401]);
    await ethers.provider.send("evm_mine");
    await expect(escrow.connect(borrower).requestLoan(principal, annualInterestRate, duration, 0))
      .to.be.revertedWithCustomError(escrow, "StaleExchangeRate");
  });

  it("enforces roles, borrower restrictions and exact amounts", async function () {
    await escrow.connect(borrower).requestLoan(principal, annualInterestRate, duration, 0);
    await expect(escrow.connect(lender).submitRiskAssessment(1, riskScore, riskHash))
      .to.be.revertedWithCustomError(escrow, "AccessControlUnauthorizedAccount");
    await expect(escrow.connect(lender).pause()).to.be.revertedWithCustomError(escrow, "AccessControlUnauthorizedAccount");
    await expect(escrow.connect(lender).markDefaulted(1)).to.be.revertedWithCustomError(escrow, "AccessControlUnauthorizedAccount");
    await escrow.connect(owner).submitRiskAssessment(1, riskScore, riskHash);
    await expect(escrow.connect(borrower).fundLoan(1, { value: principal }))
      .to.be.revertedWithCustomError(escrow, "BorrowerCannotFundOwnLoan");
    await expect(escrow.connect(lender).fundLoan(1, { value: principal - 1n }))
      .to.be.revertedWithCustomError(escrow, "IncorrectFundingAmount");
    await escrow.connect(lender).fundLoan(1, { value: principal });
    const due = await escrow.repaymentAmount(1);
    await expect(escrow.connect(lender).repayLoan(1, { value: due }))
      .to.be.revertedWithCustomError(escrow, "BorrowerOnly");
    await expect(escrow.connect(borrower).repayLoan(1, { value: due - 1n }))
      .to.be.revertedWithCustomError(escrow, "IncorrectRepaymentAmount");
  });

  it("rejects repeated and invalid state transitions", async function () {
    await expect(escrow.connect(owner).submitRiskAssessment(1, riskScore, riskHash))
      .to.be.revertedWithCustomError(escrow, "InvalidLoanId");
    await escrow.connect(borrower).requestLoan(principal, annualInterestRate, duration, 0);
    await expect(escrow.connect(borrower).repayLoan(1, { value: principal }))
      .to.be.revertedWithCustomError(escrow, "InvalidLoanState");
    await escrow.connect(owner).submitRiskAssessment(1, riskScore, riskHash);
    await expect(escrow.connect(owner).submitRiskAssessment(1, riskScore, riskHash))
      .to.be.revertedWithCustomError(escrow, "RiskAssessmentAlreadySubmitted");
    await escrow.connect(lender).fundLoan(1, { value: principal });
    await expect(escrow.connect(lender).fundLoan(1, { value: principal }))
      .to.be.revertedWithCustomError(escrow, "InvalidLoanState");
    await escrow.connect(borrower).repayLoan(1, { value: await escrow.repaymentAmount(1) });
    await expect(escrow.connect(borrower).repayLoan(1, { value: principal }))
      .to.be.revertedWithCustomError(escrow, "InvalidLoanState");
    await expect(escrow.connect(owner).markDefaulted(1))
      .to.be.revertedWithCustomError(escrow, "InvalidLoanState");
  });

  it("pauses funding and repayment and resumes them after unpause", async function () {
    await escrow.connect(borrower).requestLoan(principal, annualInterestRate, duration, 0);
    await escrow.connect(owner).submitRiskAssessment(1, riskScore, riskHash);
    await escrow.connect(owner).pause();
    await expect(escrow.connect(lender).fundLoan(1, { value: principal }))
      .to.be.revertedWithCustomError(escrow, "EnforcedPause");
    await escrow.connect(owner).unpause();
    await escrow.connect(lender).fundLoan(1, { value: principal });
    await escrow.connect(owner).pause();
    await expect(escrow.connect(borrower).repayLoan(1, { value: await escrow.repaymentAmount(1) }))
      .to.be.revertedWithCustomError(escrow, "EnforcedPause");
    await escrow.connect(owner).unpause();
    await escrow.connect(borrower).repayLoan(1, { value: await escrow.repaymentAmount(1) });
    expect((await escrow.loans(1)).state).to.equal(2n);
  });

  it("only defaults an active loan once it reaches its due date", async function () {
    await escrow.connect(borrower).requestLoan(principal, annualInterestRate, 86400, 0);
    await escrow.connect(owner).submitRiskAssessment(1, riskScore, riskHash);
    await escrow.connect(lender).fundLoan(1, { value: principal });
    await expect(escrow.connect(owner).markDefaulted(1)).to.be.revertedWithCustomError(escrow, "LoanNotPastDue");
    const loan = await escrow.loans(1);
    await ethers.provider.send("evm_setNextBlockTimestamp", [Number(loan.startTime + loan.duration)]);
    await expect(escrow.connect(owner).markDefaulted(1)).to.emit(escrow, "LoanDefaulted").withArgs(1);
    expect((await escrow.loans(1)).state).to.equal(3n);
    await expect(escrow.connect(borrower).repayLoan(1, { value: principal }))
      .to.be.revertedWithCustomError(escrow, "InvalidLoanState");
  });

  it("reverts funding and preserves the request when the borrower rejects ETH", async function () {
    const receiver = await (await ethers.getContractFactory("AdversarialReceiver")).deploy(await escrow.getAddress());
    await receiver.request(principal);
    await escrow.submitRiskAssessment(1, riskScore, riskHash);
    await receiver.configure(true, false);
    await expect(escrow.connect(lender).fundLoan(1, { value: principal }))
      .to.be.revertedWithCustomError(escrow, "TransferFailed");
    const loan = await escrow.loans(1);
    expect(loan.state).to.equal(0n);
    expect(loan.lender).to.equal(ethers.ZeroAddress);
    await receiver.configure(false, false);
    await escrow.connect(lender).fundLoan(1, { value: principal });
    expect((await escrow.loans(1)).state).to.equal(1n);
  });

  it("reverts repayment and preserves the active loan when the lender rejects ETH", async function () {
    const receiver = await (await ethers.getContractFactory("AdversarialReceiver")).deploy(await escrow.getAddress());
    await escrow.connect(borrower).requestLoan(principal, annualInterestRate, duration, 0);
    await escrow.submitRiskAssessment(1, riskScore, riskHash);
    await receiver.fund(1, { value: principal });
    await receiver.configure(true, false);
    const due = await escrow.repaymentAmount(1);
    await expect(escrow.connect(borrower).repayLoan(1, { value: due }))
      .to.be.revertedWithCustomError(escrow, "TransferFailed");
    expect((await escrow.loans(1)).state).to.equal(1n);
    await receiver.configure(false, false);
    await escrow.connect(borrower).repayLoan(1, { value: due });
    expect((await escrow.loans(1)).state).to.equal(2n);
  });

  it("blocks reentrant funding from the borrower and lender transfer callbacks", async function () {
    const receiver = await (await ethers.getContractFactory("AdversarialReceiver")).deploy(await escrow.getAddress());
    await receiver.request(principal);
    await escrow.submitRiskAssessment(1, riskScore, riskHash);
    await receiver.configure(false, true);
    await escrow.connect(lender).fundLoan(1, { value: principal });
    expect(await receiver.reentrySucceeded()).to.equal(false);
    expect(await receiver.reentryError()).to.equal(ethers.id("ReentrancyGuardReentrantCall()").slice(0, 10));
    expect((await escrow.loans(1)).state).to.equal(1n);

    await escrow.connect(borrower).requestLoan(principal, annualInterestRate, duration, 0);
    await escrow.submitRiskAssessment(2, riskScore, riskHash);
    await receiver.fund(2, { value: principal });
    const due = await escrow.repaymentAmount(2);
    await receiver.configure(false, true);
    await escrow.connect(borrower).repayLoan(2, { value: due });
    expect(await receiver.reentrySucceeded()).to.equal(false);
    expect(await receiver.reentryError()).to.equal(ethers.id("ReentrancyGuardReentrantCall()").slice(0, 10));
    expect((await escrow.loans(2)).state).to.equal(2n);
  });

  it("rejects funding and repayment overpayments", async function () {
    await escrow.connect(borrower).requestLoan(principal, annualInterestRate, duration, 0);
    await escrow.submitRiskAssessment(1, riskScore, riskHash);
    await expect(escrow.connect(lender).fundLoan(1, { value: principal + 1n }))
      .to.be.revertedWithCustomError(escrow, "IncorrectFundingAmount");
    await escrow.connect(lender).fundLoan(1, { value: principal });
    const due = await escrow.repaymentAmount(1);
    await expect(escrow.connect(borrower).repayLoan(1, { value: due + 1n }))
      .to.be.revertedWithCustomError(escrow, "IncorrectRepaymentAmount");
  });

  it("records local gas usage for the lending lifecycle", async function () {
    const request = await (await escrow.connect(borrower).requestLoan(principal, annualInterestRate, duration, 0)).wait();
    const assessment = await (await escrow.submitRiskAssessment(1, riskScore, riskHash)).wait();
    const funding = await (await escrow.connect(lender).fundLoan(1, { value: principal })).wait();
    const repayment = await (await escrow.connect(borrower).repayLoan(1, { value: await escrow.repaymentAmount(1) })).wait();
    console.log(`    Local gas: request=${request.gasUsed} assessment=${assessment.gasUsed} funding=${funding.gasUsed} repayment=${repayment.gasUsed}`);
  });
});
