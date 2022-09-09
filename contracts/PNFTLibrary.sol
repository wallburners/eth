// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts-upgradeable/utils/cryptography/ECDSAUpgradeable.sol";

library PNFTLibrary {
  bytes16 private constant _HEX_SYMBOLS = "0123456789abcdef";

  function addr2Bytes(address addr) private pure returns (bytes memory) {
    bytes memory byteAddr = new bytes(40);
    uint160 b = uint160(addr);
    for (uint i = 0; i < 40; i++) {
      byteAddr[i] = _HEX_SYMBOLS[b & 0xf];
      b >>= 4;
    }
    return byteAddr;
  }

  function contractURI(
    string memory dns,
    string memory name
  ) external pure returns (string memory) {
    return string(bytes.concat(
      "https://",
      bytes(dns),
      "/metacontract/",
      bytes(name)
    ));
  }

  function uri(
    string memory dns,
    string memory name,
    uint256 tokenId
  ) external pure returns (string memory) {
    // That should be plenty already although not enough for uint256.
    bytes memory buffer = new bytes(32);
    // Do not start at 32 or you will end at -1 which is not good for Uint
    for (uint i = buffer.length; i > 0; i--) {
      buffer[i - 1] = _HEX_SYMBOLS[tokenId & 0xf];
      tokenId >>= 4;
    }
    return string(bytes.concat(
      "https://",
      bytes(dns),
      "/meta/", bytes(name),
      "/0x", buffer));
  }

  function checkTokenAndGetSigner(
    uint256 tokenId,
    uint256 price,
    address owner,
    address buyer,
    uint256 deadline,
    uint256 cutAmount,
    address cutAccount,
    bytes memory signature,
    bytes32 domainSeparator,
    bool tokenExists,
    address currentOwner
  ) public view returns (address) {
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

    if (tokenExists) {
      require(owner == currentOwner, "WBR: invalid token  - owner changed");
    }
    require(signer != address(0), "WBR: invalid price signature");
    require(block.timestamp < deadline, "WBR: price signature expired");
    return signer;
  }
}
