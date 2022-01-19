// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/draft-EIP712.sol";

contract WBSigner is EIP712 {
  bytes32 private constant SP_HASH = keccak256(
    "SP(uint256 tokenId,uint256 price,address owner,uint256 deadline)"
  );

  constructor() EIP712("Wallburners", "1") {
  }

  function getPurchaseTokenSigner(
    uint256 tokenId,
    uint256 price,
    address owner,
    uint256 deadline,
    bytes memory signature
  ) public view returns (address) {
    bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
      SP_HASH, tokenId, price, owner, deadline
    )));
    address signer = ECDSA.recover(
      ECDSA.toEthSignedMessageHash(digest),
      signature
    );
    return signer;
  }
}
