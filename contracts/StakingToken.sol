// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title StakingToken (STK)
/// @notice ERC-20 staking token used by StakingVault. Owner can mint for rewards.
contract StakingToken is ERC20, Ownable {
    uint256 public constant MAX_SUPPLY = 1_000_000_000 ether;

    constructor(uint256 initialSupply) ERC20("NovaStake Token", "STK") Ownable(msg.sender) {
        require(initialSupply <= MAX_SUPPLY, "STK: exceeds max supply");
        _mint(msg.sender, initialSupply);
    }

    /// @notice Mint tokens to `to`. Restricted to owner.
    function mint(address to, uint256 amount) external onlyOwner {
        require(to != address(0), "STK: zero address");
        require(totalSupply() + amount <= MAX_SUPPLY, "STK: cap exceeded");
        _mint(to, amount);
    }
}
