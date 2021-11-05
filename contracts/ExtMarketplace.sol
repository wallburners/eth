// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "./Wallburners.sol";

contract ExtMarketplace
{

  //  ERC-721 contract to call to move stuff.
  Wallburners wbContract;

  constructor(address wb) {
    wbContract = Wallburners(wb);
  }


  function buyFrom(address currentOwner, uint256 tokenId) public payable {
    wbContract.transferFrom(currentOwner, msg.sender, tokenId);
    (bool success, ) = currentOwner.call{value:msg.value}("");
    require(success, "Transfer failed.");
  }

}
