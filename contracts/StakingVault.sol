// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// @title StakingVault
/// @notice Stake STK, earn a stream of STK rewards proportional to your share of total stake.
///         Uses the Synthetix reward-per-token accumulator for O(1) reward accounting.
contract StakingVault is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    IERC20 public immutable stakingToken;
    IERC20 public immutable rewardToken;

    uint256 public totalStaked;
    uint256 public rewardRate;          // reward tokens distributed per second
    uint256 public lastUpdateTime;
    uint256 public rewardPerTokenStored;
    uint256 public rewardsPaid;         // total rewards claimed + accrued

    mapping(address => uint256) public balanceOf;
    mapping(address => uint256) public userRewardPerTokenPaid;
    mapping(address => uint256) public rewards;

    event Staked(address indexed user, uint256 amount);
    event Unstaked(address indexed user, uint256 amount);
    event RewardsClaimed(address indexed user, uint256 amount);
    event RewardRateUpdated(uint256 oldRate, uint256 newRate);
    event RewardsFunded(address indexed from, uint256 amount);

    error ZeroAmount();
    error InsufficientStake(uint256 available, uint256 requested);
    error NoRewards();
    error ZeroRewardRate();

    modifier updateReward(address account) {
        rewardPerTokenStored = rewardPerToken();
        lastUpdateTime = block.timestamp;
        if (account != address(0)) {
            rewards[account] = earned(account);
            userRewardPerTokenPaid[account] = rewardPerTokenStored;
        }
        _;
    }

    constructor(address _stakingToken, address _rewardToken, uint256 _rewardRate)
        Ownable(msg.sender)
    {
        require(_stakingToken != address(0) && _rewardToken != address(0), "Vault: zero token");
        stakingToken = IERC20(_stakingToken);
        rewardToken = IERC20(_rewardToken);
        rewardRate = _rewardRate;
        lastUpdateTime = block.timestamp;
        emit RewardRateUpdated(0, _rewardRate);
    }

    /// @notice Accrued reward per token staked, scaled by 1e18.
    function rewardPerToken() public view returns (uint256) {
        if (totalStaked == 0) return rewardPerTokenStored;
        return rewardPerTokenStored
            + ((block.timestamp - lastUpdateTime) * rewardRate * 1e18) / totalStaked;
    }

    /// @notice Unclaimed rewards for `account`.
    function earned(address account) public view returns (uint256) {
        return ((balanceOf[account] * (rewardPerToken() - userRewardPerTokenPaid[account])) / 1e18)
            + rewards[account];
    }

    /// @notice Stake `amount` tokens.
    function stake(uint256 amount)
        external
        nonReentrant
        whenNotPaused
        updateReward(msg.sender)
    {
        if (amount == 0) revert ZeroAmount();
        totalStaked += amount;
        balanceOf[msg.sender] += amount;
        stakingToken.safeTransferFrom(msg.sender, address(this), amount);
        emit Staked(msg.sender, amount);
    }

    /// @notice Unstake `amount` tokens; keeps accrued rewards claimable.
    function unstake(uint256 amount)
        external
        nonReentrant
        whenNotPaused
        updateReward(msg.sender)
    {
        if (amount == 0) revert ZeroAmount();
        if (balanceOf[msg.sender] < amount) revert InsufficientStake(balanceOf[msg.sender], amount);
        totalStaked -= amount;
        balanceOf[msg.sender] -= amount;
        stakingToken.safeTransfer(msg.sender, amount);
        emit Unstaked(msg.sender, amount);
    }

    /// @notice Claim all accrued rewards.
    function claimRewards()
        external
        nonReentrant
        whenNotPaused
        updateReward(msg.sender)
        returns (uint256 payout)
    {
        payout = rewards[msg.sender];
        if (payout == 0) revert NoRewards();
        rewards[msg.sender] = 0;
        rewardsPaid += payout;
        rewardToken.safeTransfer(msg.sender, payout);
        emit RewardsClaimed(msg.sender, payout);
    }

    /// @notice Unstake everything and claim rewards in one call.
    function exit() external nonReentrant {
        uint256 staked = balanceOf[msg.sender];
        if (staked > 0) {
            totalStaked -= staked;
            balanceOf[msg.sender] = 0;
            stakingToken.safeTransfer(msg.sender, staked);
            emit Unstaked(msg.sender, staked);
        }
        _claimInternal(msg.sender);
    }

    function _claimInternal(address account) internal updateReward(account) {
        uint256 payout = rewards[account];
        if (payout == 0) return;
        rewards[account] = 0;
        rewardsPaid += payout;
        rewardToken.safeTransfer(account, payout);
        emit RewardsClaimed(account, payout);
    }

    // ---- Admin ----

    /// @notice Fund the vault with reward tokens for distribution.
    function fundRewards(uint256 amount) external onlyOwner {
        if (amount == 0) revert ZeroAmount();
        rewardToken.safeTransferFrom(msg.sender, address(this), amount);
        emit RewardsFunded(msg.sender, amount);
    }

    function setRewardRate(uint256 newRate) external onlyOwner {
        if (newRate == 0) revert ZeroRewardRate();
        uint256 old = rewardRate;
        rewardRate = newRate;
        emit RewardRateUpdated(old, newRate);
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    /// @notice Emergency escape hatch: owner recovers stuck tokens (never touches user stakes).
    function rescue(address token, address to, uint256 amount) external onlyOwner {
        require(token != address(stakingToken), "Vault: stakes are user funds");
        require(to != address(0), "Vault: zero address");
        IERC20(token).safeTransfer(to, amount);
    }

    function rewardReserve() external view returns (uint256) {
        return rewardToken.balanceOf(address(this));
    }
}
