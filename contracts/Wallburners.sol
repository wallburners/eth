// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts-upgradeable/token/ERC721/ERC721Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC721/extensions/ERC721PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/cryptography/ECDSAUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/cryptography/draft-EIP712Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";

contract Wallburners is
    Initializable,
    OwnableUpgradeable,
    AccessControlUpgradeable,
    ERC721PausableUpgradeable,
    EIP712Upgradeable
{

  event Mint(uint256 indexed tokenId, uint64 indexed editionId, uint32 rank);

  bytes32 public constant BURN_OPERATOR_ROLE = keccak256("BURN_OPERATOR_ROLE");

  /// @custom:oz-upgrades-unsafe-allow constructor
  constructor() initializer {}

  function initialize() public initializer {
    __AccessControl_init();
    __Ownable_init();
    __ERC721_init("Wallburners", "WBR");
    __EIP712_init("Wallburners", "1");
    _setupRole(DEFAULT_ADMIN_ROLE, msg.sender);
    _setupRole(BURN_OPERATOR_ROLE, msg.sender);
  }

  function _baseURI() internal view virtual override returns (string memory) {
    return "https://wallburners.art/burn/metadata/";
  }

  function _beforeTokenTransfer(
      address from,
      address to,
      uint256 tokenId
  ) internal virtual override(
      ERC721PausableUpgradeable
  ) {
    super._beforeTokenTransfer(from, to, tokenId);
  }

  function mint(uint64 editionId, uint32 rank) public returns (uint256) {
    require(hasRole(BURN_OPERATOR_ROLE, msg.sender),
            "WBR: must have burn operator role to mint");
    return _mintBurn(editionId, rank);
  }

  function _mintBurn(uint64 editionId, uint32 rank) private returns (uint256) {
    uint256 tokenId = 2 ** 32 * editionId + rank;
    emit Mint(tokenId, editionId, rank);
    _mint(msg.sender, tokenId);
    return tokenId;
  }

  function buyAtPrice(
    uint256 tokenId,
    uint256 price,
    address owner,
    uint256 deadline,
    bytes memory signature
  ) public payable {
    bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
      keccak256("SP(uint256 tokenId,uint256 price,address owner,uint256 deadline)"),
      tokenId,
      price,
      owner,
      deadline
    )));
    address signer = ECDSAUpgradeable.recover(
      ECDSAUpgradeable.toEthSignedMessageHash(digest),
      signature
    );

    if (_exists(tokenId)) {
      require(owner == ownerOf(tokenId), "WBR: invalid token  - owner changed");
      require(
        hasRole(BURN_OPERATOR_ROLE, signer) || signer == owner,
        "WBR: price signer must be owner or burn operator"
      );
    } else {
      require(
        hasRole(BURN_OPERATOR_ROLE, signer),
        "WBR: price signer must be burn operator"
      );
    }
    require(signer != address(0), "WBR: invalid price signature");
    require(block.timestamp < deadline, "WBR: price signature expired");
    require(msg.value == price, "WBR: did not send expected price");

    address payable seller;
    if (_exists(tokenId)) {
      seller = payable(ownerOf(tokenId));
      _safeTransfer(seller, msg.sender, tokenId, "");
    } else {
      //  Directly mints to the msg.sender
      _mintBurn(uint64(tokenId >> 32), uint32(tokenId));
      seller = payable(signer);
    }
    if (msg.value > 0) {
      seller.transfer(msg.value);
    }
  }

  function pause() public {
    require(hasRole(DEFAULT_ADMIN_ROLE, msg.sender),
            "WBR: only default admin can pause");
    _pause();
  }

  function unpause() public {
    require(hasRole(DEFAULT_ADMIN_ROLE, msg.sender),
            "WBR: only default admin can pause");
    _unpause();
  }

  function supportsInterface(bytes4 interfaceId) public view override(
      AccessControlUpgradeable,
      ERC721Upgradeable
  ) returns (bool) {
    return super.supportsInterface(interfaceId);
  }

}
