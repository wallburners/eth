// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract WBERC721 is ERC721, Ownable {
  bytes16 private constant _HEX_SYMBOLS = "0123456789abcdef";
  constructor() ERC721("WBR", "Wallburners") {}
  
  function privateMint(address to, uint256 tokenId) external onlyOwner {
    _mint(to, tokenId);
  }

  function exists(uint256 tokenId) external view onlyOwner returns (bool) {
    return _exists(tokenId);
  }

  function privateTransfer(address _from, address _to, uint256 _tokenId)
    external onlyOwner
  {
    // Bypass ownership or approval check.
    _safeTransfer(_from, _to, _tokenId, "");
  }

  function tokenURI(uint256 tokenId) public pure override
    returns (string memory)
  {
    // That should be plenty already although not enough for uint256.
    bytes memory buffer = new bytes(32);
    // Do not start at 32 or you will end at -1 which is not good for Uint
    for (uint256 i = buffer.length; i > 0; i--) {
      buffer[i - 1] = _HEX_SYMBOLS[tokenId & 0xf];
      tokenId >>= 4;
    }
    return string(bytes.concat("https://wallburners.art/meta/0x", buffer));
  }

  function debugAddr(address a) public pure
    returns (string memory)
  {
    uint256 tokenId = uint256(uint160(address(a)));
    // That should be plenty already although not enough for uint256.
    bytes memory buffer = new bytes(32);
    // Do not start at 32 or you will end at -1 which is not good for Uint
    for (uint256 i = buffer.length; i > 0; i--) {
      buffer[i - 1] = _HEX_SYMBOLS[tokenId & 0xf];
      tokenId >>= 4;
    }
    return string(buffer);
  }
}
