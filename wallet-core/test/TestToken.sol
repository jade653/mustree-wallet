// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/// Test-only token. `noReturn` mimics tokens like USDT whose transfer() returns nothing.
contract TestToken {
    string public symbol = "TST";
    uint8 public decimals = 6;
    bool immutable noReturn;
    mapping(address => uint256) public balanceOf;

    constructor(bool noReturn_) {
        noReturn = noReturn_;
        balanceOf[msg.sender] = 1000 * 10 ** 6;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        if (noReturn) {
            assembly {
                return(0, 0)
            }
        }
        return true;
    }
}
