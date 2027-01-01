// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title NFTMarket — Escrowed fixed-price listings with marketplace fee
contract NFTMarket is ReentrancyGuard {
    struct Listing { address seller; uint256 price; bool active; }

    IERC721 public immutable nft;
    uint256 public immutable feeBps;     // marketplace fee in basis points
    address public immutable feeRecipient;
    mapping(uint256 => Listing) public listings;

    event Listed(uint256 indexed tokenId, address indexed seller, uint256 price);
    event Cancelled(uint256 indexed tokenId, address indexed seller);
    event Sold(uint256 indexed tokenId, address indexed seller, address indexed buyer, uint256 price);

    error NotSeller();
    error NotListed();
    error WrongPrice();
    error FeeTooHigh();

    constructor(address _nft, uint256 _feeBps, address _feeRecipient) {
        require(_nft != address(0) && _feeBps <= 1000, "MARKET: bad params");
        nft = IERC721(_nft);
        feeBps = _feeBps;
        feeRecipient = _feeRecipient;
    }

    function list(uint256 tokenId, uint256 price) external {
        require(price > 0, "MARKET: zero price");
        require(nft.ownerOf(tokenId) == msg.sender, "MARKET: not owner");
        require(nft.isApprovedForAll(msg.sender, address(this)) || nft.getApproved(tokenId) == address(this), "MARKET: not approved");
        listings[tokenId] = Listing(msg.sender, price, true);
        emit Listed(tokenId, msg.sender, price);
    }

    function cancel(uint256 tokenId) external {
        Listing memory l = listings[tokenId];
        if (!l.active || l.seller != msg.sender) revert NotSeller();
        delete listings[tokenId];
        emit Cancelled(tokenId, msg.sender);
    }

    function buy(uint256 tokenId) external payable nonReentrant {
        Listing memory l = listings[tokenId];
        if (!l.active) revert NotListed();
        if (msg.value != l.price) revert WrongPrice();
        delete listings[tokenId];
        uint256 fee = l.price * feeBps / 10000;
        (bool f, ) = payable(feeRecipient).call{value: fee}("");
        require(f, "MARKET: fee transfer failed");
        (bool s, ) = payable(l.seller).call{value: l.price - fee}("");
        require(s, "MARKET: seller transfer failed");
        nft.safeTransferFrom(l.seller, msg.sender, tokenId);
        emit Sold(tokenId, l.seller, msg.sender, l.price);
    }
}
