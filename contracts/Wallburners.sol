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

  //  Mapping tokenID to renter/borrower (if rental is in progress) or
  // buyer (purchase in progress before transfer) or seller (purchase after
  // transfer).
  mapping(uint256 => address) private _otherParty;

  //  Mapping tokenID to escrowed (or rental) amount.
  mapping(uint256 => uint256) private _escrowedAmount;

  struct Operation {
    bool active; // By default everything is 0/false
    bool rental;
    bool isExpiration;
    uint256 time; // To interpret as a duration or expiration date based on bool
  }

  //  Mapping tokenID to params for operation in progress.
  mapping(uint256 => Operation) private _operation;

  bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

  constructor() ERC721("Wallburners", "WBR") {
    _setupRole(DEFAULT_ADMIN_ROLE, msg.sender);
    _setupRole(MINTER_ROLE, msg.sender);
  }

  function _baseURI() internal view virtual override returns (string memory) {
    return "https://wallburners.art/woamta/";
  }

  function _beforeTokenTransfer(
      address from,
      address to,
      uint256 tokenId
  ) internal virtual override(ERC721Enumerable, ERC721Pausable) {
    super._beforeTokenTransfer(from, to, tokenId);
  }

  function mint() public returns (uint256) {
    require(hasRole(MINTER_ROLE, msg.sender),
            "WBR: must have minter role to mint");

    uint256 tokenId = totalSupply() + 1;
    _mint(msg.sender, tokenId);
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
    require(_escrowedAmount[tokenId] == 0, "WBR: money already escrowed.");
    require(!_operation[tokenId].active, "WBR: purchase or rental in progress");
    _escrowedAmount[tokenId] = msg.value;
    _operation[tokenId].active = true;
    _operation[tokenId].rental = false;
    _operation[tokenId].time = 0;
    _otherParty[tokenId] = msg.sender;
  }

  function _transfer(
      address from,
      address to,
      uint256 tokenId
  ) internal override {
    if (_operation[tokenId].active) {
      require(!_operation[tokenId].rental, "WBR: rental already in progress");
    }
    if (_escrowedAmount[tokenId] > 0) {
      require(_otherParty[tokenId] == to,
              "WBR: transfer to non-buyer. Refund before.");
    }
    _operation[tokenId].active = true;
    _operation[tokenId].rental = false;
    _operation[tokenId].time = 0;
    _otherParty[tokenId] = from;
    super._transfer(from, to, tokenId);
  }

  function confirmLockChange(uint256 tokenId) public {
    require(hasRole(DEFAULT_ADMIN_ROLE, msg.sender),
            "WBR: only default admin can confirm lock change");
    require(_operation[tokenId].active && !_operation[tokenId].rental,
            "WBR: no purchase in progress");

    _operation[tokenId].active = false;
    _operation[tokenId].rental = false;

    sendEscrowedAmountToOtherParty(tokenId);
  }

  function sendEscrowedAmountToOtherParty(uint256 tokenId) internal {
    require(_otherParty[tokenId] != address(0),
            "WBR: no other party to send to.");

    uint256 amount = _escrowedAmount[tokenId];
    address payable seller = payable(_otherParty[tokenId]);

    _operation[tokenId].active = false;
    _otherParty[tokenId] = address(0);
    _escrowedAmount[tokenId] = 0;

    if (amount > 0) {
      seller.transfer(amount);
    }
  }

  function rent(uint256 tokenId, uint32 duration) public payable {
    require(!_operation[tokenId].active, "WBR: rental or purchase in progress");
    require(duration < 86400 * 30, "WBR: max rental duration is 30 days");
    _operation[tokenId].active = true;
    _operation[tokenId].rental = true;
    _operation[tokenId].isExpiration = true;
    _operation[tokenId].time = duration;
    _escrowedAmount[tokenId] = msg.value;
    _otherParty[tokenId] = msg.sender;
  }

  function startRental(uint256 tokenId) public payable {
    require(hasRole(DEFAULT_ADMIN_ROLE, msg.sender),
            "WBR: only default admin can confirm access to rental");
    require(_operation[tokenId].active && _operation[tokenId].rental,
            "WBR: no rental in progress");

    _operation[tokenId].isExpiration = false;
    _operation[tokenId].time = block.timestamp + _operation[tokenId].time;
  }

  function closeRental(uint256 tokenId) public payable {
    require(hasRole(DEFAULT_ADMIN_ROLE, msg.sender),
            "WBR: only default admin can confirm end of rental");
    require(_operation[tokenId].active && _operation[tokenId].rental,
            "WBR: no rental in progress");

    _operation[tokenId].active = false;
    _operation[tokenId].rental = false;
    _operation[tokenId].isExpiration = false;
    _operation[tokenId].time = 0;

    sendEscrowedAmountToOtherParty(tokenId);
  }

}
