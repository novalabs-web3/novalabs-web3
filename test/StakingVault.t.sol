// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {StakingToken} from "../contracts/StakingToken.sol";
import {StakingVault} from "../contracts/StakingVault.sol";

contract StakingVaultTest is Test {
    StakingToken token;
    StakingVault vault;
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    uint256 constant REWARD_RATE = 10 ether; // 10 STK / sec

    function setUp() public {
        token = new StakingToken(1_000_000 ether);
        token.mint(alice, 10_000 ether);
        token.mint(bob, 10_000 ether);
        vault = new StakingVault(address(token), address(token), REWARD_RATE);
        token.mint(address(vault), 100_000 ether); // pre-fund rewards
    }

    function _approve(address user, uint256 amt) internal {
        vm.startPrank(user);
        token.approve(address(vault), amt);
        vm.stopPrank();
    }

    function test_StakeAndBalance() public {
        _approve(alice, 1000 ether);
        vm.prank(alice);
        vault.stake(1000 ether);
        assertEq(vault.balanceOf(alice), 1000 ether);
        assertEq(vault.totalStaked(), 1000 ether);
        assertEq(token.balanceOf(alice), 9000 ether);
        assertEq(token.balanceOf(address(vault)), 101_000 ether);
    }

    function test_RewardsAccrueOverTime() public {
        _approve(alice, 1000 ether);
        vm.prank(alice);
        vault.stake(1000 ether);
        vm.warp(block.timestamp + 100);
        assertEq(vault.earned(alice), 1000 ether); // sole staker gets full rewardRate
        vm.prank(alice);
        vault.claimRewards();
        assertEq(vault.earned(alice), 0);
        assertEq(token.balanceOf(alice), 10_000 ether); // 9000 + 1000 reward
    }

    function test_ProportionalRewardsTwoStakers() public {
        _approve(alice, 1000 ether);
        vm.prank(alice);
        vault.stake(1000 ether);
        _approve(bob, 3000 ether);
        vm.prank(bob);
        vault.stake(3000 ether);

        vm.warp(block.timestamp + 40);
        // alice 25% -> 100 STK, bob 75% -> 300 STK
        assertEq(vault.earned(alice), 100 ether);
        assertEq(vault.earned(bob), 300 ether);
    }

    function test_UnstakeKeepsRewards() public {
        _approve(alice, 1000 ether);
        vm.prank(alice);
        vault.stake(1000 ether);
        vm.warp(block.timestamp + 50);
        vm.prank(alice);
        vault.unstake(400 ether);
        assertEq(vault.balanceOf(alice), 600 ether);
        assertEq(vault.earned(alice), 500 ether);
        assertEq(token.balanceOf(alice), 9400 ether);
    }

    function test_ExitUnstakesAndClaims() public {
        _approve(alice, 1000 ether);
        vm.prank(alice);
        vault.stake(1000 ether);
        vm.warp(block.timestamp + 20);
        vm.prank(alice);
        vault.exit();
        assertEq(vault.balanceOf(alice), 0);
        assertEq(vault.totalStaked(), 0);
        assertEq(vault.earned(alice), 0);
        assertEq(token.balanceOf(alice), 10_200 ether);
    }

    function test_RevertZeroAmount() public {
        vm.prank(alice);
        vm.expectRevert(StakingVault.ZeroAmount.selector);
        vault.stake(0);
    }

    function test_RevertInsufficientStake() public {
        _approve(alice, 1000 ether);
        vm.prank(alice);
        vault.stake(100 ether);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(StakingVault.InsufficientStake.selector, 100 ether, 200 ether));
        vault.unstake(200 ether);
    }

    function test_RevertWhenPaused() public {
        _approve(alice, 1000 ether);
        vm.prank(owner);
        vault.pause();
        vm.prank(alice);
        vm.expectRevert();
        vault.stake(100 ether);
    }

    function test_OnlyOwnerSetRewardRate() public {
        vm.prank(alice);
        vm.expectRevert();
        vault.setRewardRate(20 ether);
        vm.prank(owner);
        vault.setRewardRate(20 ether);
        assertEq(vault.rewardRate(), 20 ether);
    }

    function test_RescueCannotTouchStakes() public {
        _approve(alice, 1000 ether);
        vm.prank(alice);
        vault.stake(1000 ether);
        vm.prank(owner);
        vm.expectRevert("Vault: stakes are user funds");
        vault.rescue(address(token), owner, 1000 ether);
    }

    function testFuzz_StakeUnstakeConservesBalance(uint96 amt) public {
        uint256 a = uint256(amt);
        vm.assume(a > 0 && a <= 10_000 ether);
        _approve(alice, 10_000 ether);
        vm.prank(alice);
        vault.stake(a);
        vm.prank(alice);
        vault.unstake(a);
        assertEq(vault.balanceOf(alice), 0);
        assertEq(token.balanceOf(alice), 10_000 ether);
    }
}
