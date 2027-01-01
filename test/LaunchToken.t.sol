// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {Test} from "forge-std/Test.sol";
import {LaunchToken} from "../contracts/LaunchToken.sol";
import {IDOPresale} from "../contracts/IDOPresale.sol";

contract LaunchTokenTest is Test {
    LaunchToken project; LaunchToken quote; IDOPresale ido;
    address alice = makeAddr("alice");
    function setUp() public {
        project = new LaunchToken("Project", "PRJ", 1_000_000 ether, 100_000 ether);
        quote = new LaunchToken("USD Coin", "USDC", 10_000_000 ether, 1_000_000 ether);
        quote.mint(alice, 10_000 ether);
        ido = new IDOPresale(address(project), address(quote), 100 ether, 1000 ether, 7 days);
        project.mint(address(ido), 500_000 ether);
    }
    function test_MintCap() public {
        assertEq(project.remainingCap(), 900_000 ether);
        project.mint(alice, 100 ether);
        assertEq(project.balanceOf(alice), 100 ether);
    }
    function test_RevertCapExceeded() public {
        vm.prank(owner);
        vm.expectRevert("TOKEN: cap exceeded");
        project.mint(alice, 900_001 ether);
    }
    function test_IDOContributeAndClaim() public {
        vm.startPrank(alice);
        quote.approve(address(ido), 100 ether);
        ido.contribute(100 ether);
        assertEq(ido.allocationOf(alice), 10_000 ether); // 100 * 100
        vm.warp(block.timestamp + 8 days);
        ido.claim();
        assertEq(project.balanceOf(alice), 10_000 ether);
        vm.stopPrank();
    }
    function test_RevertCapExceededOnContribute() public {
        vm.startPrank(alice);
        quote.approve(address(ido), 2000 ether);
        vm.expectRevert(abi.encodeWithSelector(IDOPresale.CapExceeded.selector, 1000 ether));
        ido.contribute(2000 ether);
        vm.stopPrank();
    }
    function test_WithdrawFunds() public {
        vm.startPrank(alice);
        quote.approve(address(ido), 100 ether);
        ido.contribute(100 ether);
        vm.stopPrank();
        vm.warp(block.timestamp + 8 days);
        ido.withdrawFunds();
        assertEq(quote.balanceOf(owner), 1_000_100 ether);
    }
}
