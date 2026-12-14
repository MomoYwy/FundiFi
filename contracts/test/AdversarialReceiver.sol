// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {P2PLendingEscrow} from "../P2PLendingEscrow.sol";

contract AdversarialReceiver {
    P2PLendingEscrow public immutable escrow;
    uint256 public loanId;
    bool public rejectTransfer;
    bool public attemptReentry;
    bool public reentrySucceeded;
    bytes4 public reentryError;

    constructor(P2PLendingEscrow escrow_) {
        escrow = escrow_;
    }

    function configure(bool reject_, bool reenter_) external {
        rejectTransfer = reject_;
        attemptReentry = reenter_;
        reentrySucceeded = false;
        reentryError = bytes4(0);
    }

    function request(uint256 principal) external {
        loanId = escrow.requestLoan(principal, 1200, 365 days, P2PLendingEscrow.LoanTier.Tier1);
    }

    function fund(uint256 id) external payable {
        loanId = id;
        escrow.fundLoan{value: msg.value}(id);
    }

    function repay(uint256 id) external payable {
        escrow.repayLoan{value: msg.value}(id);
    }

    receive() external payable {
        if (rejectTransfer) revert("reject");
        if (attemptReentry) {
            bytes memory data;
            (reentrySucceeded, data) = address(escrow).call{value: msg.value}(
                abi.encodeCall(P2PLendingEscrow.fundLoan, (loanId))
            );
            if (data.length >= 4) reentryError = bytes4(data);
        }
    }
}
