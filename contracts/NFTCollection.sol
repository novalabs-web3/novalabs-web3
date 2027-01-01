// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721Enumerable} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title NFTCollection — Capped ERC-721 mint with per-wallet limit & EIP-2981 royalties
contract NFTCollection is ERC721Enumerable, ERC2981, Ownable, ReentrancyGuard {
    uint256 public immutable maxSupply;
    uint256 public immutable mintPrice;
    uint256 public immutable maxPerWallet;
    string private baseURI_;

    event Minted(address indexed to, uint256 indexed tokenId);

    error SoldOut();
    error WrongPrice();
    error WalletLimit();

    constructor(
        string memory name_, string memory symbol_, string memory baseURI_,
        uint256 maxSupply_, uint256 mintPrice_, uint256 maxPerWallet_,
        address royaltyReceiver, uint96 royaltyBps
    ) ERC721(name_, symbol_) Ownable(msg.sender) {
        require(maxSupply_ > 0 && maxPerWallet_ > 0, "NFT: bad params");
        baseURI_ = baseURI_;
        maxSupply = maxSupply_;
        mintPrice = mintPrice_;
        maxPerWallet = maxPerWallet_;
        _setDefaultRoyalty(royaltyReceiver, royaltyBps);
    }

    function mint(uint256 quantity) external payable nonReentrant {
        if (totalSupply() + quantity > maxSupply) revert SoldOut();
        if (balanceOf(msg.sender) + quantity > maxPerWallet) revert WalletLimit();
        if (msg.value != mintPrice * quantity) revert WrongPrice();
        for (uint256 i = 0; i < quantity; i++) {
            uint256 id = totalSupply() + 1;
            _safeMint(msg.sender, id);
            emit Minted(msg.sender, id);
        }
    }

    function setBaseURI(string calldata uri) external onlyOwner { baseURI_ = uri; }
    function _baseURI() internal view override returns (string memory) { return baseURI_; }
    function withdraw() external onlyOwner {
        (bool ok, ) = payable(msg.sender).call{value: address(this).balance}("");
        require(ok, "NFT: withdraw failed");
    }

    function supportsInterface(bytes4 interfaceId)
        public view override(ERC721Enumerable, ERC2981) returns (bool)
    { return super.supportsInterface(interfaceId); }
}
