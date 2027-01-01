// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Burnable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title LaunchToken — ERC-20 for token launches / IDO projects
contract LaunchToken is ERC20Burnable, Ownable {
    uint256 public immutable cap;
    uint256 public minted;

    event TokensMinted(address indexed to, uint256 amount);

    constructor(string memory name_, string memory symbol_, uint256 cap_, uint256 initialSupply)
        ERC20(name_, symbol_) Ownable(msg.sender)
    {
        require(cap_ > 0, "TOKEN: zero cap");
        require(initialSupply <= cap_, "TOKEN: initial > cap");
        cap = cap_;
        _mint(msg.sender, initialSupply);
        minted = initialSupply;
    }

    function mint(address to, uint256 amount) external onlyOwner {
        require(to != address(0), "TOKEN: zero address");
        require(minted + amount <= cap, "TOKEN: cap exceeded");
        minted += amount;
        _mint(to, amount);
        emit TokensMinted(to, amount);
    }

    function remainingCap() external view returns (uint256) { return cap - minted; }
}
