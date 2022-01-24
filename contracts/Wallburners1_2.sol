// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts-upgradeable/token/ERC721/extensions/IERC721MetadataUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/security/PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

import './WBERC721.sol';
import './WBSignChecker.sol';

contract Wallburners1_2 is
    Initializable,
    PausableUpgradeable,
    AccessControlUpgradeable,
    UUPSUpgradeable,
    IERC721MetadataUpgradeable
{
  WBERC721 wbERC721;
  WBSignChecker wbSignChecker;

  event Mint(uint256 indexed tokenId, uint64 indexed editionId, uint32 rank);
  event PROUT(address signer);

  bytes32 public constant BURN_OPERATOR_ROLE = keccak256("BURN_OPERATOR_ROLE");

  /// @custom:oz-upgrades-unsafe-allow constructor
  constructor() initializer {}

  function initialize(WBERC721 myERC721, WBSignChecker mySignChecker) public initializer {
    __Context_init_unchained();
    __ERC165_init_unchained();
    __AccessControl_init_unchained();
    __Pausable_init_unchained();
    __AccessControl_init();
    __UUPSUpgradeable_init();
    wbERC721 = myERC721;
    wbSignChecker = mySignChecker;
    _setupRole(DEFAULT_ADMIN_ROLE, msg.sender);
    _setupRole(BURN_OPERATOR_ROLE, msg.sender);
  }

  function _authorizeUpgrade(address newImplementation)
    internal
    onlyRole(DEFAULT_ADMIN_ROLE)
    override {
  }

  function tokenURI(uint256 tokenId) public view override
    returns (string memory)
  {
    return wbERC721.tokenURI(tokenId);
  }

  function mint(uint64 editionId, uint32 rank) public returns (uint256) {
    require(hasRole(BURN_OPERATOR_ROLE, msg.sender),
            "WBR: must have burn operator role to mint");
    return _mintBurn(editionId, rank);
  }

  function _mintBurn(uint64 editionId, uint32 rank) private returns (uint256) {
    uint256 tokenId = 2 ** 32 * editionId + rank;
    emit Mint(tokenId, editionId, rank);
    wbERC721.privateMint(msg.sender, tokenId);
    return tokenId;
  }

  function approve(address to, uint256 tokenId) external {
    wbERC721.approve(to, tokenId);
  }

  function balanceOf(address owner) external view returns (uint256 balance) {
    return wbERC721.balanceOf(owner);
  }

  function getApproved(uint256 tokenId) external view
    returns (address operator)
  {
    return wbERC721.getApproved(tokenId);
  }

  function isApprovedForAll(address owner, address operator)
    external view returns (bool)
  {
    return wbERC721.isApprovedForAll(owner, operator);
  }

  function setApprovalForAll(address operator, bool approved) external {
    wbERC721.setApprovalForAll(operator, approved);
  }

  function name() external pure returns (string memory) {
    return "Wallburners";
  }

  function symbol() external pure returns (string memory) {
    return "WBR";
  }

  function ownerOf(uint256 tokenId) external view returns (address owner) {
    return wbERC721.ownerOf(tokenId);
  }

  function safeTransferFrom(address from, address to, uint256 tokenId)
    external override
  {
    wbERC721.safeTransferFrom(from, to, tokenId);
  }

  function transferFrom(address from, address to, uint256 tokenId)
    external
  {
    wbERC721.transferFrom(from, to, tokenId);
  }
  
  function safeTransferFrom(
    address from,
    address to,
    uint256 tokenId,
    bytes calldata data
  ) public {
    wbERC721.safeTransferFrom(from, to, tokenId, data);
  }
  
  function buyAtPrice(
    uint256 tokenId,
    uint256 price,
    address owner,
    uint256 deadline,
    bytes memory signature
  ) public payable {
    address signer = wbSignChecker.getSigner(
      tokenId,
      price,
      owner,
      deadline,
      signature
    );
    bool tokenExists = wbERC721.exists(tokenId);
    address currentOwner; // Only if tokenExists

    if (tokenExists) {
      currentOwner = wbERC721.ownerOf(tokenId);
      require(owner == currentOwner, "WBR: invalid token  - owner changed");
      require(
        hasRole(BURN_OPERATOR_ROLE, signer) || signer == owner,
        wbERC721.debugAddr(signer)
      );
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
    if (tokenExists) {
      seller = payable(currentOwner);
      wbERC721.privateTransfer(seller, msg.sender, tokenId);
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
      AccessControlUpgradeable, IERC165Upgradeable
  ) returns (bool) {
    return super.supportsInterface(interfaceId);
  }
}
