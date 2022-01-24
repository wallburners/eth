// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts/utils/cryptography/draft-EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

contract WBSignChecker is EIP712 {

  constructor() EIP712("Wallburners", "1") {}

  function getSigner(
    uint256 tokenId,
    uint256 price,
    address owner,
    uint256 deadline,
    bytes memory signature
  ) public view returns (address) {
    bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
      keccak256(
        "SP(uint256 tokenId,uint256 price,address owner,uint256 deadline)"
      ),
      tokenId,
      price,
      owner,
      deadline
    )));
    return ECDSA.recover(ECDSA.toEthSignedMessageHash(digest), signature);
  }
}
