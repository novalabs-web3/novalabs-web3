// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {Test} from "forge-std/Test.sol";
import {NFTCollection} from "../contracts/NFTCollection.sol";
import {NFTMarket} from "../contracts/NFTMarket.sol";

contract NFTCollectionTest is Test {
    NFTCollection nft; NFTMarket market;
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    function setUp() public {
        nft = new NFTCollection("NovaPunks", "NPK", "ipfs://base/", 100, 0.01 ether, 3, owner, 500);
        market = new NFTMarket(address(nft), 250, owner);
    }
    function test_Mint() public {
        vm.prank(alice);
        nft.mint{value: 0.02 ether}(2);
        assertEq(nft.balanceOf(alice), 2);
        assertEq(nft.totalSupply(), 2);
        assertEq(address(nft).balance, 0.02 ether);
    }
    function test_RevertWrongPrice() public {
        vm.prank(alice);
        vm.expectRevert(NFTCollection.WrongPrice.selector);
        nft.mint{value: 0.01 ether}(2);
    }
    function test_RevertWalletLimit() public {
        vm.prank(alice);
        vm.expectRevert(NFTCollection.WalletLimit.selector);
        nft.mint{value: 0.04 ether}(4);
    }
    function test_MarketBuy() public {
        vm.prank(alice);
        nft.mint{value: 0.01 ether}(1);
        vm.startPrank(alice);
        nft.setApprovalForAll(address(market), true);
        market.list(1, 1 ether);
        vm.stopPrank();
        vm.prank(bob);
        market.buy{value: 1 ether}(1);
        assertEq(nft.ownerOf(1), bob);
        assertEq(address(market).balance, 0);
    }
}
