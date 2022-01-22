// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

library WBLibrary {
  bytes16 private constant _HEX_SYMBOLS = "0123456789abcdef";

  function uri(uint256 tokenId) external pure returns (string memory) {
    // That should be plenty already although not enough for uint256.
    bytes memory buffer = new bytes(32);
    // Do not start at 32 or you will end at -1 which is not good for Uint
    for (uint256 i = buffer.length; i > 0; i--) {
      buffer[i - 1] = _HEX_SYMBOLS[tokenId & 0xf];
      tokenId >>= 4;
    }
    return string(bytes.concat("https://wallburners.art/meta/0x", buffer));
  }

  function purchaseToken(
    uint256 tokenId,
    uint256 price,
    address owner,
    uint256 deadline
  ) public pure returns (bytes32) {
    return keccak256(abi.encode(
      keccak256("SP(uint256 tokenId,uint256 price,address owner,uint256 deadline)"),
      tokenId,
      price,
      owner,
      deadline
    ));
  }
}
