// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts-upgradeable/token/ERC721/ERC721Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC721/extensions/ERC721PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ContextUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/cryptography/ECDSAUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/cryptography/draft-EIP712Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

import './WBLibrary.sol';

contract Wallburners1_2 is
    Initializable,
    ContextUpgradeable,
    AccessControlUpgradeable,
    UUPSUpgradeable,
    ERC721PausableUpgradeable,
    EIP712Upgradeable
{
  address secondarySaleAccount;
  uint256 secondarySalePercent;

  function setSecondary(uint256 percent, address account)
    public virtual onlyRole(DEFAULT_ADMIN_ROLE)
  {
    require(percent < 50, 'WBR: 2ndary sale < 50%');
    secondarySalePercent = percent;
    if (percent != 0) {
      require(account != address(0), 'WBR: 2ndary sale account must exist');
      secondarySaleAccount = account;
    }
  }

  // For Opensea 2ndary sales, waiting for EIP2981. See
  // https://docs.opensea.io/docs/contract-level-metadata
  function contractURI() public view returns (string memory) {
    return "https://wallburners.art/metacontract";
  }

  event Mint(uint256 indexed tokenId, uint64 indexed editionId, uint32 rank);

  bytes32 public constant BURN_OPERATOR_ROLE = keccak256("BURN_OPERATOR_ROLE");

  /// @custom:oz-upgrades-unsafe-allow constructor
  constructor() initializer {}

  function initialize() public initializer {
    __Context_init_unchained();
    __ERC165_init_unchained();
    __AccessControl_init_unchained();
    __ERC721_init_unchained("Wallburners", "WBR");
    __Pausable_init_unchained();
    __ERC721Pausable_init_unchained();
    __AccessControl_init();
    __EIP712_init("Wallburners", "1");
    __UUPSUpgradeable_init();
    _setupRole(DEFAULT_ADMIN_ROLE, _msgSender());
    _setupRole(BURN_OPERATOR_ROLE, _msgSender());
  }

  function _authorizeUpgrade(address newImplementation)
    internal
    onlyRole(DEFAULT_ADMIN_ROLE)
    override {
  }

  function tokenURI(uint256 tokenId) public view override
    returns (string memory)
  {
    require(_exists(tokenId), "ERC721Metadata: tokenURI token !exists");
    return WBLibrary.uri(tokenId);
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

  function mint(uint64 editionId, uint32 rank)
    public onlyRole(BURN_OPERATOR_ROLE) returns (uint256) {
    return _mintBurn(editionId, rank);
  }

  function _mintBurn(uint64 editionId, uint32 rank) private returns (uint256) {
    uint256 tokenId = 2 ** 32 * editionId + rank;
    emit Mint(tokenId, editionId, rank);
    _mint(_msgSender(), tokenId);
    return tokenId;
  }

  function buyAtPrice(
    uint256 tokenId,
    uint256 price,
    address owner,
    uint256 deadline,
    bytes memory signature
  ) public payable {
    bytes32 digest = _hashTypedDataV4(
      WBLibrary.purchaseToken(tokenId, price, owner, deadline)
    );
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

    address payable seller;
    if (_exists(tokenId)) {
      seller = payable(ownerOf(tokenId));
      _safeTransfer(seller, _msgSender(), tokenId, "");
    } else {
      //  Directly mints to the _msgSender()
      _mintBurn(uint64(tokenId >> 32), uint32(tokenId));
      seller = payable(signer);
    }
    if (price > 0) {
      uint256 secondaryCut = price * secondarySalePercent / 100;
      if (secondaryCut > 0) {
        payable(secondarySaleAccount).transfer(secondaryCut);
      }
      seller.transfer(price - secondaryCut);
    }
  }

  function pause() public onlyRole(DEFAULT_ADMIN_ROLE) {
    _pause();
  }

  function unpause() public onlyRole(DEFAULT_ADMIN_ROLE) {
    _unpause();
  }

  function supportsInterface(bytes4 interfaceId) public view override(
      AccessControlUpgradeable,
      ERC721Upgradeable
  ) returns (bool) {
    return super.supportsInterface(interfaceId);
  }

}
