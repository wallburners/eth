// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts-upgradeable/token/ERC721/ERC721Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/token/ERC721/extensions/ERC721PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ContextUpgradeable.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/draft-EIP712.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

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

contract Wallburners is
    Initializable,
    ContextUpgradeable,
    AccessControlUpgradeable,
    UUPSUpgradeable,
    ERC721PausableUpgradeable
{

  event Mint(uint256 indexed tokenId, uint64 indexed editionId, uint32 rank);

  bytes32 public constant BURN_OPERATOR_ROLE = keccak256("BURN_OPERATOR_ROLE");
  //  EIP712 contract to recover signer of purchase token
  WBSigner wbSigner;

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
    __UUPSUpgradeable_init();
    _setupRole(DEFAULT_ADMIN_ROLE, _msgSender());
    _setupRole(BURN_OPERATOR_ROLE, _msgSender());
    wbSigner = new WBSigner();
  }

  function _authorizeUpgrade(address newImplementation)
    internal
    onlyRole(DEFAULT_ADMIN_ROLE)
    override {
  }

  function _baseURI() internal view virtual override returns (string memory) {
    return "https://wallburners.art/meta/";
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
    require(hasRole(BURN_OPERATOR_ROLE, _msgSender()),
            "WBR: only burnop can mint");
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
    address signer = wbSigner.getPurchaseTokenSigner(
      tokenId, price, owner, deadline, signature
    );
    bool tokenExists = _exists(tokenId);
    address currentOwner;
    if (tokenExists) {
      currentOwner = ownerOf(tokenId);
      require(owner == currentOwner, "WBR: bad token - owner changed");
      require(
        hasRole(BURN_OPERATOR_ROLE, signer) || signer == owner,
        "WBR: signer != owner or burnop"
      );
    } else {
      require(
        hasRole(BURN_OPERATOR_ROLE, signer),
        "WBR: signer != burnop"
      );
    }
    require(signer != address(0), "WBR: bad price signer");
    require(block.timestamp < deadline, "WBR: expired price signature");
    require(msg.value == price, "WBR: unexpected value");

    address payable seller;
    if (tokenExists) {
      seller = payable(currentOwner);
      _safeTransfer(seller, _msgSender(), tokenId, "");
    } else {
      //  Directly mints to the _msgSender()
      _mintBurn(uint64(tokenId >> 32), uint32(tokenId));
      seller = payable(signer);
    }
    if (msg.value > 0) {
      seller.transfer(msg.value);
    }
  }

  function pause() public onlyRole(DEFAULT_ADMIN_ROLE) {
    _pause();
  }

  function unpause() public {
    require(hasRole(DEFAULT_ADMIN_ROLE, _msgSender()),
            "WBR: bad role to unpause");
    _unpause();
  }

  function supportsInterface(bytes4 interfaceId) public view override(
      AccessControlUpgradeable,
      ERC721Upgradeable
  ) returns (bool) {
    return super.supportsInterface(interfaceId);
  }

}
