// SPDX-License-Identifier: UNLICENSED
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Pausable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/draft-EIP712.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

contract Wallburners is
    AccessControl,
    ERC721Enumerable,
    ERC721Pausable,
    EIP712
{

  //  Mapping tokenID to price. Actual price is 1 wei cheaper, meaning
  // that a value of 1 actually means anybody can get it for free
  // (only have to pay gas) and a value of 0 means it's not for sale.
  mapping(uint256 => uint256) private _salePricePlusOne;

  event Mint(uint256 indexed tokenId, uint64 indexed editionId, uint32 rank);
  event OnSale(uint256 indexed tokenId, uint256 indexed salePrice);
  event StopSale(uint256 indexed tokenId);

  bytes32 public constant BURN_OPERATOR_ROLE = keccak256("BURN_OPERATOR_ROLE");

  constructor() ERC721("Wallburners", "WBR") EIP712("Wallburners", "1") {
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

  //  Mints and make available for sale right away.
  function mint(
      uint64 editionId,
      uint32 rank,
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

  function domainHash(
    uint256 tokenId,
    uint256 price,
    uint256 deadline
  ) public view returns (bytes32) {
    bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
      keccak256("SP(uint256 tokenId,uint256 price,uint256 deadline)"),
      tokenId,
      price,
      deadline
    )));
    return digest;
    //return _domainSeparatorV4();
    //return keccak256(abi.encode(block.chainid));
    //return keccak256(abi.encode(
      //keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
      //keccak256("Wallburners"),
      //keccak256("1"),
      //block.chainid,
      //address(this)
    //));
  }

  function buyAtPrice(
    uint256 tokenId,
    uint256 price,
    uint256 deadline,
    bytes memory signature
  ) public payable {
    bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
      keccak256("SP(uint256 tokenId,uint256 price,uint256 deadline)"),
      tokenId,
      price,
      deadline
    )));
    address signer = ECDSA.recover(
      ECDSA.toEthSignedMessageHash(digest),
      signature
    );
    require(
      hasRole(BURN_OPERATOR_ROLE, signer),
      "WBR: invalid price signer"
    );
    require(signer != address(0), "WBR: invalid price signature");

    require(block.timestamp < deadline, "WBR: price signature expired");
    if (_exists(tokenId)) {
      putOnSale(tokenId, price);
      buy(tokenId);
    } else {
      _mintBurn(uint64(tokenId >> 32), uint32(tokenId));
      //address payable seller = payable(signer);
      //if (msg.value > 0) {
      //  seller.transfer(msg.value);
      //}
    }
  }

  function buy(uint256 tokenId) public payable {
    require(_salePricePlusOne[tokenId] != 0, "WBR: token not for sale.");
    uint256 amount = _salePricePlusOne[tokenId] - 1;
    require(msg.value >= amount, "WBR: can only buy at displayed price");
    address payable seller = payable(ownerOf(tokenId));

    // Not for sale anymore.
    _stopSale(tokenId);
    ERC721(this).safeTransferFrom(seller, msg.sender, tokenId);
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
