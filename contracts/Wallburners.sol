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

  enum TransferState
  {
    NOT_STARTED,
    INITIATED,
    RECEIVED,
    SRC_DELETED,
    COMPLETE
  }

  // Mapping tokenID to transfer status.
  mapping(uint256 => TransferState) private _transferState;

  //  Mapping tokenID to other party (buyer before transfer called and
  // preivous owner after). Reset when everything done
  // (ie assets transferred and escrow withdrawn).
  mapping(uint256 => address) private _otherParty;

  //  Mapping tokenID to escrowed amount.
  mapping(uint256 => uint256) private _escrowedAmount;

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

  function buy(uint256 tokenId, uint256 amount) public payable {
    require(_transferState[tokenId] == TransferState.NOT_STARTED,
            "WBR: transfer already in progress");
    require(_escrowedAmount[tokenId] == 0, "WBR: money already escrowed.");
    require(_otherParty[tokenId] == address(0),
            "WBR: invalid transfer in progress");
    require(msg.value >= amount, "WBR: I don't believe in tipping");
    _escrowedAmount[tokenId] = amount;
    _otherParty[tokenId] = msg.sender;
  }

  function _transfer(
      address from,
      address to,
      uint256 tokenId
  ) internal override {
    require(_transferState[tokenId] == TransferState.NOT_STARTED,
            "WBR: transfer already in progress");
    if (_escrowedAmount[tokenId] > 0) {
      require(_otherParty[tokenId] == to,
              "WBR: transfer to non-buyer. Refund beofre.");
    }
    _transferState[tokenId] = TransferState.INITIATED;
    _otherParty[tokenId] = from;
    super._transfer(from, to, tokenId);
  }

  function confirmReceipt(uint256 tokenId) public {
      require(ownerOf(tokenId) == msg.sender);
      if (_transferState[tokenId] == TransferState.INITIATED) {
          _transferState[tokenId] = TransferState.RECEIVED;
      } else if (_transferState[tokenId] == TransferState.SRC_DELETED) {
          _transferState[tokenId] = TransferState.COMPLETE;
          paySeller(tokenId);
      } else if (_transferState[tokenId] == TransferState.RECEIVED) {
          revert("WBR: already received.");
      } else {
          revert("WBR: invalid state for confirmReceipt");
      }
  }

  function confirmDelete(uint256 tokenId) public {
      require(_otherParty[tokenId] == msg.sender);
      if (_transferState[tokenId] == TransferState.INITIATED) {
          _transferState[tokenId] = TransferState.SRC_DELETED;
      } else if (_transferState[tokenId] == TransferState.RECEIVED) {
          _transferState[tokenId] = TransferState.COMPLETE;
          paySeller(tokenId);
      } else if (_transferState[tokenId] == TransferState.SRC_DELETED) {
          revert("WBR: already deleted.");
      } else {
          revert("WBR: invalid state for confirmDelete");
      }
  }

  function paySeller(uint256 tokenId) internal {
      require(_transferState[tokenId] == TransferState.COMPLETE);

      uint256 amount = _escrowedAmount[tokenId];
      address payable seller = payable(msg.sender);

      _transferState[tokenId] = TransferState.NOT_STARTED;
      _otherParty[tokenId] = address(0);
      _escrowedAmount[tokenId] = 0;

      if (amount > 0) {
        seller.transfer(amount);
      }
  }
}
