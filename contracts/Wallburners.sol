// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Pausable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

contract Wallburners is
    AccessControl,
    ERC721Enumerable,
    ERC721Pausable
{

  //  Mapping tokenID to price. Actual price is 1 wei cheaper, meaning
  // that a value of 1 actually means anybody can get it for free
  // (only have to pay gas) and a value of 0 means it's not for sale.
  mapping(uint256 => uint256) private _salePricePlusOne;

  event Mint(uint256 indexed tokenId, uint32 indexed editionId, uint16 rank);
  event OnSale(uint256 indexed tokenId, uint256 indexed salePrice);
  event StopSale(uint256 indexed tokenId);

  bytes32 public constant BURN_OPERATOR_ROLE = keccak256("BURN_OPERATOR_ROLE");

  constructor() ERC721("Wallburners", "WBR") {
    _setupRole(DEFAULT_ADMIN_ROLE, msg.sender);
    _setupRole(BURN_OPERATOR_ROLE, msg.sender);
    setApprovalForAll(address(this), true);
  }

  function _baseURI() internal view virtual override returns (string memory) {
    return "https://wallburners.art/burn/metadata/";
  }

  function _beforeTokenTransfer(
      address from,
      address to,
      uint256 tokenId
  ) internal virtual override(ERC721Enumerable, ERC721Pausable) {
    require(_salePricePlusOne[tokenId] == 0, 'WBR: no transfer when on sale');
    super._beforeTokenTransfer(from, to, tokenId);
  }

  function mint(uint32 editionId, uint16 rank) public returns (uint256) {
    require(hasRole(BURN_OPERATOR_ROLE, msg.sender),
            "WBR: must have burn operator role to mint");

    uint256 tokenId = totalSupply() + 1;
    emit Mint(tokenId, editionId, rank);
    _mint(msg.sender, tokenId);
    return tokenId;
  }
  //  Mints and make available for sale right away.
  function mint(
      uint32 editionId,
      uint16 rank,
      uint256 salePrice
  ) public returns (uint256) {
    uint256 tokenId = mint(editionId, rank);
    putOnSale(tokenId, salePrice);
    return tokenId;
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

  function supportsInterface(bytes4 interfaceId)
    public
    view
    override(AccessControl, ERC721, ERC721Enumerable)
    returns (bool)
  {
    return super.supportsInterface(interfaceId);
  }

  function buy(uint256 tokenId) public payable {
    require(_salePricePlusOne[tokenId] != 0, "WBR: token not for sale.");
    uint256 amount = _salePricePlusOne[tokenId] - 1;
    require(msg.value >= amount, "WBR: can only buy at displayed price");
    address payable seller = payable(ownerOf(tokenId));

    // Not for sale anymore.
    _stopSale(tokenId);
    ERC721(this).transferFrom(seller, msg.sender, tokenId);
    if (amount > 0) {
      seller.transfer(amount);
    }
  }

  // Puts on sale. If already on sale will just change the price tag
  function putOnSale(uint256 tokenId, uint256 salePrice) public payable {
    require(msg.sender == ownerOf(tokenId)
            || hasRole(BURN_OPERATOR_ROLE, msg.sender),
            'WBR: only owner and burn operator can put on sale');
    _salePricePlusOne[tokenId] = salePrice + 1;
    emit OnSale(tokenId, salePrice);
  }

  function stopSale(uint256 tokenId) public payable {
    require(msg.sender == ownerOf(tokenId)
            || hasRole(BURN_OPERATOR_ROLE, msg.sender),
            'WBR: only owner and burn operator can stop a sale');
    _stopSale(tokenId);
  }

  function _stopSale(uint256 tokenId) private {
    _salePricePlusOne[tokenId] = 0;
    emit StopSale(tokenId);
  }

}
