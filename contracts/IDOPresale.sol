// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title IDOPresale — Fixed-price token sale (quote token -> project token)
/// @notice Users contribute quote tokens, receive project tokens pro-rata up to a hard cap.
///         After sale ends, owner withdraws raised funds; users claim their allocation.
contract IDOPresale is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable projectToken;
    IERC20 public immutable quoteToken;
    uint256 public immutable rate;          // project tokens per 1 quote token (1e18 scale)
    uint256 public immutable hardCap;       // max quote tokens raised
    uint256 public immutable saleEnd;       // timestamp
    uint256 public totalRaised;

    mapping(address => uint256) public contributed;
    mapping(address => bool) public claimed;

    event Contributed(address indexed user, uint256 quoteAmount, uint256 tokenAllocation);
    event Claimed(address indexed user, uint256 tokenAmount);
    event Withdrawn(address indexed owner, uint256 amount);

    error SaleEnded();
    error CapExceeded(uint256 remaining);
    error NothingToClaim();
    error AlreadyClaimed();
    error SaleNotEnded();

    constructor(
        address _projectToken, address _quoteToken,
        uint256 _rate, uint256 _hardCap, uint256 _duration
    ) Ownable(msg.sender) {
        require(_projectToken != address(0) && _quoteToken != address(0), "IDO: zero token");
        require(_rate > 0 && _hardCap > 0 && _duration > 0, "IDO: bad params");
        projectToken = IERC20(_projectToken);
        quoteToken = IERC20(_quoteToken);
        rate = _rate;
        hardCap = _hardCap;
        saleEnd = block.timestamp + _duration;
    }

    function allocationOf(address user) public view returns (uint256) {
        return contributed[user] * rate / 1e18;
    }

    function contribute(uint256 amount) external nonReentrant {
        if (block.timestamp >= saleEnd) revert SaleEnded();
        uint256 remaining = hardCap - totalRaised;
        if (amount > remaining) revert CapExceeded(remaining);
        totalRaised += amount;
        contributed[msg.sender] += amount;
        quoteToken.safeTransferFrom(msg.sender, address(this), amount);
        emit Contributed(msg.sender, amount, allocationOf(msg.sender));
    }

    function claim() external nonReentrant {
        if (block.timestamp < saleEnd) revert SaleNotEnded();
        if (claimed[msg.sender]) revert AlreadyClaimed();
        uint256 alloc = allocationOf(msg.sender);
        if (alloc == 0) revert NothingToClaim();
        claimed[msg.sender] = true;
        projectToken.safeTransfer(msg.sender, alloc);
        emit Claimed(msg.sender, alloc);
    }

    function withdrawFunds() external onlyOwner nonReentrant {
        if (block.timestamp < saleEnd) revert SaleNotEnded();
        uint256 bal = quoteToken.balanceOf(address(this));
        quoteToken.safeTransfer(msg.sender, bal);
        emit Withdrawn(msg.sender, bal);
    }

    function timeLeft() external view returns (uint256) {
        return block.timestamp >= saleEnd ? 0 : saleEnd - block.timestamp;
    }
}
