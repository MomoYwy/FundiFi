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

  it("rejects invalid tier amounts", async function () {
    const belowTierOne = 49_900_000_000_000_000n;
    const aboveTierTwo = 1_500_100_000_000_000_000n;

    await expect(
      escrow
        .connect(borrower)
        .requestLoan(belowTierOne, annualInterestRate, duration, 0),
    ).to.be.revertedWithCustomError(escrow, "InvalidLoanAmount");

    await expect(
      escrow
        .connect(borrower)
        .requestLoan(aboveTierTwo, annualInterestRate, duration, 1),
    ).to.be.revertedWithCustomError(escrow, "InvalidLoanAmount");
  });

  it("rejects invalid interest rates and durations", async function () {
    await expect(
      escrow
        .connect(borrower)
        .requestLoan(principal, 5_001n, duration, 0),
    ).to.be.revertedWithCustomError(escrow, "InvalidInterestRate");

    await expect(
      escrow
        .connect(borrower)
        .requestLoan(principal, annualInterestRate, 86_399n, 0),
    ).to.be.revertedWithCustomError(escrow, "InvalidDuration");

    await expect(
      escrow
        .connect(borrower)
        .requestLoan(
          principal,
          annualInterestRate,
          365n * 24n * 60n * 60n * 3_651n,
          0,
        ),
    ).to.be.revertedWithCustomError(escrow, "InvalidDuration");
  });

  it("allows only the oracle role to submit a risk assessment once", async function () {
    await escrow
      .connect(borrower)
      .requestLoan(principal, annualInterestRate, duration, 0);
    const loanId = await escrow.loanCount();

    await expect(
      escrow
        .connect(borrower)
        .submitRiskAssessment(loanId, riskScore, riskHash),
    ).to.be.revertedWithCustomError(escrow, "AccessControlUnauthorizedAccount");

    await escrow
      .connect(owner)
      .submitRiskAssessment(loanId, riskScore, riskHash);

    await expect(
      escrow
        .connect(owner)
        .submitRiskAssessment(loanId, riskScore, riskHash),
    ).to.be.revertedWithCustomError(escrow, "RiskAssessmentAlreadySubmitted");

    await expect(
      escrow.connect(owner).submitRiskAssessment(99n, riskScore, riskHash),
    ).to.be.revertedWithCustomError(escrow, "InvalidLoanId");
  });

  it("rejects borrower self-funding and incorrect funding amounts", async function () {
    await escrow
      .connect(borrower)
      .requestLoan(principal, annualInterestRate, duration, 0);
    const loanId = await escrow.loanCount();
    await escrow
      .connect(owner)
      .submitRiskAssessment(loanId, riskScore, riskHash);

    await expect(
      escrow.connect(borrower).fundLoan(loanId, { value: principal }),
    ).to.be.revertedWithCustomError(escrow, "BorrowerCannotFundOwnLoan");

    await expect(
      escrow
        .connect(lender)
        .fundLoan(loanId, { value: principal - 1n }),
    ).to.be.revertedWithCustomError(escrow, "IncorrectFundingAmount");
  });

  it("allows only the borrower to repay an active loan", async function () {
    await escrow
      .connect(borrower)
      .requestLoan(principal, annualInterestRate, duration, 0);
    const loanId = await escrow.loanCount();
    await escrow
      .connect(owner)
      .submitRiskAssessment(loanId, riskScore, riskHash);
    await escrow.connect(lender).fundLoan(loanId, { value: principal });
    const amountDue = await escrow.repaymentAmount(loanId);

    await expect(
      escrow.connect(lender).repayLoan(loanId, { value: amountDue }),
    ).to.be.revertedWithCustomError(escrow, "BorrowerOnly");

    await expect(
      escrow.connect(borrower).repayLoan(loanId, { value: amountDue - 1n }),
    ).to.be.revertedWithCustomError(escrow, "IncorrectRepaymentAmount");
  });

  it("unpauses the contract for normal loan requests", async function () {
    await escrow.connect(owner).pause();
    await escrow.connect(owner).unpause();

    await escrow
      .connect(borrower)
      .requestLoan(principal, annualInterestRate, duration, 0);

    expect(await escrow.loanCount()).to.equal(1n);
  });

  it("marks an active loan defaulted only after its duration", async function () {
    await escrow
      .connect(borrower)
      .requestLoan(principal, annualInterestRate, duration, 0);
    const loanId = await escrow.loanCount();
    await escrow
      .connect(owner)
      .submitRiskAssessment(loanId, riskScore, riskHash);
    await escrow.connect(lender).fundLoan(loanId, { value: principal });

    await expect(
      escrow.connect(owner).markDefaulted(loanId),
    ).to.be.revertedWithCustomError(escrow, "LoanNotPastDue");

    await ethers.provider.send("evm_increaseTime", [Number(duration)]);
    await ethers.provider.send("evm_mine");

    await escrow.connect(owner).markDefaulted(loanId);
    const defaultedLoan = await escrow.loans(loanId);
    expect(defaultedLoan.state).to.equal(3n);
  });
});
