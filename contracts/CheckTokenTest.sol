// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts-upgradeable/utils/cryptography/ECDSAUpgradeable.sol";
import "hardhat/console.sol";

// Test contract
library CheckTokenTest {

  function getSigner(
    uint256 tokenId,
    uint256 price,
    address owner,
    address buyer,
    uint256 deadline,
    uint256 cutAmount,
    address cutAccount,
    bytes memory signature,
    bytes32 domainSeparator
  ) public pure returns (address) {
    bytes32 digest = ECDSAUpgradeable.toTypedDataHash(
      domainSeparator,
      keccak256(abi.encode(
        keccak256("SP(uint256 tokenId,uint256 price,address owner,address buyer,uint256 deadline,uint256 cutAmount,address cutAccount)"),
        tokenId, price, owner, buyer, deadline, cutAmount, cutAccount
      ))
    );
    address signer = ECDSAUpgradeable.recover(
      ECDSAUpgradeable.toEthSignedMessageHash(digest),
      signature
    );
    return signer;
  }

  function getStructHash(
    uint256 tokenId,
    uint256 price,
    address owner,
    address buyer,
    uint256 deadline,
    uint256 cutAmount,
    address cutAccount
  ) public pure returns (bytes32) {
    return keccak256(abi.encode(
      keccak256("SP(uint256 tokenId,uint256 price,address owner,address buyer,uint256 deadline,uint256 cutAmount,address cutAccount)"),
      tokenId, price, owner, buyer, deadline, cutAmount, cutAccount
    ));
  }

  function getKeccak(
    uint256 tokenId,
    uint256 price,
    address owner
  ) public pure returns (bytes32) {
    return keccak256(abi.encode(tokenId, price, owner));
  }
}
