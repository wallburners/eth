// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts-upgradeable/token/ERC721/IERC721Upgradeable.sol";

contract ExtMarketplace
{

  //  ERC-721 contract to call to move stuff.
  IERC721Upgradeable wbContract;

  constructor(address wb) {
    wbContract = IERC721Upgradeable(wb);
  }


  function buyFrom(address currentOwner, uint256 tokenId) public payable {
    wbContract.transferFrom(currentOwner, msg.sender, tokenId);
    (bool success, ) = currentOwner.call{value:msg.value}("");
    require(success, "Transfer failed.");
  }

}
