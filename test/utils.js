const { assert, expect } = require('chai');

const FIVE_ETH = ethers.parseUnits('5', 'ether');
const HALF_ETH = ethers.parseUnits('0.5');
const THREE_ETH = ethers.parseUnits('3');
const FOUR_ETH = ethers.parseUnits('4');
const ZERO_ETH = ethers.parseUnits('0');

async function costInEth(tx) {
  const txReceipt = await tx.wait();
  return txReceipt.fee;
}

async function getBalance(signer) {
  let balance = await signer.provider.getBalance(signer);
  return balance;
}

async function showBalance(signer, name) {
  let balance = await getBalance(signer);
  console.log((name ? name : signer.address) + ` balance is : ${balance}`);
}

async function accountByRole(contract, accounts) {
  const BURN_OPERATOR_ROLE = await contract.BURN_OPERATOR_ROLE();
  await contract.grantRole(BURN_OPERATOR_ROLE, accounts[1]);
  return {
    contractOwner: accounts[0],
    burnOperator: accounts[1],
    buyer: accounts[2],
    seller: accounts[3],
    luckyGuy: accounts[4],
    secondarySale: accounts[5],
  };
}

async function tokenFromTx(mintTx) {
  const receipt = await mintTx.wait();
  return receipt.logs[0].args[0];
}

const editionId = 2;
let rank = 1;

async function mintForContractOwner(contract, accounts) {
  const aByRole = await accountByRole(contract, accounts);
  const mintTx = await contract.mint(editionId, rank++);
  const tokenId = await tokenFromTx(mintTx);
  let owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.contractOwner.address);
  const contractAddr = await contract.getAddress();
  const { chainId } = await contract.runner.provider.getNetwork();
  return { tokenId, aByRole, chainId, contractAddr };
}

async function signPriceWithAccount(
  domainName, contractAddress, account, tokenId, price, owner, buyer,
  deadline, cutAmount, cutAccount, chainId,
) {
  const hashedName = ethers.solidityPackedKeccak256(
    ['string'],
    [domainName],
  );
  const hashedVersion = ethers.solidityPackedKeccak256(['string'], ['1']);
  let typeHash = ethers.solidityPackedKeccak256(
    ['string'],
    ['EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)'],
  );
  const domainHash = ethers.solidityPackedKeccak256(
    ['bytes32', 'bytes32', 'bytes32', 'uint256', 'bytes32'],
    [typeHash, hashedName, hashedVersion, chainId,
      ethers.zeroPadValue(contractAddress, 32),
    ],
  );
  typeHash = ethers.solidityPackedKeccak256(
    ['string'],
    ["SP(uint256 tokenId,uint256 price,address owner,address buyer,uint256 deadline,uint256 cutAmount,address cutAccount)"],
  );
  const structHash = ethers.solidityPackedKeccak256(
    ['bytes32', 'uint256', 'uint256', 'bytes32', 'bytes32', 'uint256',
      'uint256', 'bytes32',
    ],
    [ typeHash, tokenId, price, ethers.zeroPadValue(owner, 32),
      ethers.zeroPadValue(buyer, 32), deadline, cutAmount,
      ethers.zeroPadValue(cutAccount, 32),
    ],
  );
  const hashTypedDataV4 = ethers.solidityPackedKeccak256(
    [ 'bytes', 'bytes32', 'bytes32'],
    [ '0x1901', domainHash, structHash ],
  );
  const toSign = Buffer.from(hashTypedDataV4.slice(2), 'hex');
  const signature = await account.signMessage(toSign);
  const v = signature.slice(128+2, 130+2);
  let openZeppelinSig = signature;
  if (v === '00') {
    openZeppelinSig = signature.slice(0, 128 + 2) + '1b';
  } else if (v === '01') {
    openZeppelinSig = signature.slice(0, 128 + 2) + '1c';
  }
  return {hash: hashTypedDataV4, web3Sig: signature, openZig: openZeppelinSig};
}

async function mintOneItem(contract, accounts) {
  const { burnOperator } = await accountByRole(contract, accounts);
  const mintTx = await contract.connect(burnOperator)['mint(uint64,uint32)'](
    editionId,
    rank++,
    {from: burnOperator}
  );
  const tokenId = await tokenFromTx(mintTx);
  await expect(mintTx).to.emit(contract, 'Mint')
    .withArgs(tokenId, editionId, rank - 1);
  const owner = await contract.ownerOf(tokenId);
  assert.equal(
    owner,
    burnOperator.address,
    'Minted token not owned by minter.',
  );
  return tokenId;
}

async function normalPurchase(contract, accounts, domainName) {
  const a = await accountByRole(contract, accounts);
  const price = FIVE_ETH;
  const mintTx = await contract.mint(editionId, rank++);
  const tokenId = await tokenFromTx(mintTx);
  let owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.contractOwner.address);
  const balanceSeller = await getBalance(a.contractOwner);
  let balanceBuyer = await getBalance(a.buyer);
  const deadline = Date.now() + 600 * 1000;
  const contractAddr = await contract.getAddress();
  const { chainId } = await contract.runner.provider.getNetwork();
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    a.burnOperator,
    tokenId,
    price,
    owner,
    a.buyer.address,
    deadline,
    0,
    contractAddr,
    chainId,
  );
  const buyTx = await contract.connect(a.buyer).buyAtPrice(
    tokenId,
    price,
    owner,
    deadline,
    0,
    contractAddr,
    openZig,
    { value : price }
  );
  const cost = await costInEth(buyTx);
  balanceBuyer -= cost;

  owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.buyer.address);

  const balanceAfterBuyer = await getBalance(a.buyer);
  const balanceAfterSeller = await getBalance(a.contractOwner);
  assert.equal(balanceSeller + price, balanceAfterSeller,
               'Unexpected balance for seller');
  assert.equal(balanceBuyer - price, balanceAfterBuyer,
               'Unexpected balance for buyer');
  // Now it's safe to initiate another transfer
  const xferBTx = await contract.connect(a.buyer).transferFrom(
    owner,
    a.luckyGuy.address,
    tokenId,
  );
  owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.luckyGuy.address);
}

async function cutOnSales(contract, accounts, domainName) {
  const a = await accountByRole(contract, accounts);
  const price = FIVE_ETH;
  const mintTx = await contract.mint(editionId, rank++);
  const tokenId = await tokenFromTx(mintTx);
  let owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.contractOwner.address);
  const balanceSeller = await getBalance(a.contractOwner);
  let balanceBuyer = await getBalance(a.buyer);
  const balanceSecondary = await getBalance(a.secondarySale);
  const deadline = Date.now() + 600 * 1000;
  const contractAddr = await contract.getAddress();
  const { chainId } = await contract.runner.provider.getNetwork();
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    a.burnOperator,
    tokenId,
    price,
    owner,
    a.buyer.address,
    deadline,
    HALF_ETH,
    a.secondarySale.address,
    chainId,
  );
  const buyTx = await contract.connect(a.buyer).buyAtPrice(
    tokenId,
    price,
    owner,
    deadline,
    HALF_ETH,
    a.secondarySale.address,
    openZig,
    {value : price}
  );
  const cost = await costInEth(buyTx);
  balanceBuyer -= cost;

  owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.buyer.address);

  const balanceAfterBuyer = await getBalance(a.buyer);
  const balanceAfterSeller = await getBalance(a.contractOwner);
  const balanceAfterSecondary = await getBalance(a.secondarySale);
  assert.equal(
    balanceSeller + price * 90n / 100n,
    balanceAfterSeller,
    'Unexpected balance for seller',
  );
  assert.equal(
    balanceBuyer - price,
    balanceAfterBuyer,
    'Unexpected balance for buyer',
  );
  assert.equal(
    balanceSecondary + price / 10n,
    balanceAfterSecondary,
    'Unexpected balance for account receiving cut'
  );
}

async function onSaleToBuy(contract, accounts, domainName) {
  const a = await accountByRole(contract, accounts);
  const price = FIVE_ETH;
  const mintTx = await contract.mint(editionId, rank++);
  const tokenId = await tokenFromTx(mintTx);
  await contract.safeTransferFrom(
    a.contractOwner.address,
    a.seller.address,
    tokenId,
  );
  let owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.seller.address);
  const deadline = Date.now() + 600 * 1000;
  const contractAddr = await contract.getAddress();
  const { chainId } = await contract.runner.provider.getNetwork();
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    a.burnOperator,
    tokenId,
    price,
    owner,
    a.buyer.address,
    deadline,
    0,
    contractAddr,
    chainId,
  );
  const buyTx = await contract.connect(a.buyer).buyAtPrice(
    tokenId,
    price,
    owner,
    deadline,
    0,
    contractAddr,
    openZig,
    { value : price }
  );
  owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.buyer.address);
}

async function notOwnedNoTransfer(contract, accounts) {
  const { tokenId, aByRole } = await mintForContractOwner(contract, accounts);

  await expect(contract.connect(aByRole.buyer).transferFrom(
    aByRole.contractOwner.address,
    aByRole.luckyGuy.address,
    tokenId,
  )).to.be.reverted;
  let owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.contractOwner.address);
}

async function oldOwnerToken(contract, accounts, domainName) {
  const deadline = Date.now() + 600 * 1000;
  const {
    tokenId,
    aByRole,
    contractAddr,
    chainId,
  } = await mintForContractOwner(contract, accounts);
  await contract.safeTransferFrom(
    aByRole.contractOwner.address,
    aByRole.seller.address,
    tokenId,
  );
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.seller.address,
    aByRole.buyer.address,
    deadline,
    0,
    contractAddr,
    chainId,
  );
  await contract.connect(aByRole.seller).safeTransferFrom(
    aByRole.seller.address,
    aByRole.luckyGuy.address,
    tokenId,
  );
  expect(contract.connect(aByRole.buyer).buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    deadline,
    0,
    contractAddr,
    openZig,
    { value : FIVE_ETH }
  )).to.be.reverted;
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.luckyGuy.address);
}

async function badBuyerToken(contract, accounts, domainName) {
  const deadline = Date.now() + 599 * 1000;
  const {
    tokenId,
    aByRole,
    contractAddr,
    chainId,
  } = await mintForContractOwner(contract, accounts);
  await contract.safeTransferFrom(
    aByRole.contractOwner.address,
    aByRole.seller.address,
    tokenId,
  );
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.seller.address,
    aByRole.buyer.address,
    deadline,
    0,
    contractAddr,
    chainId,
  );
  expect(contract.connect(aByRole.luckyGuy).buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.seller.address,
    deadline,
    0,
    contractAddr,
    openZig,
    { value : FIVE_ETH }
  )).to.be.reverted;
}

async function operatorTokenKOAfterTransfer(contract, accounts, domainName) {
  const deadline = Date.now() + 600 * 1000;
  const {
    tokenId,
    aByRole,
    contractAddr,
    chainId,
  } = await mintForContractOwner(contract, accounts);
  await contract.safeTransferFrom(
    aByRole.contractOwner.address,
    aByRole.seller.address,
    tokenId,
  );
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.seller.address,
    aByRole.buyer.address,
    deadline,
    HALF_ETH,
    aByRole.secondarySale.address,
    chainId,
  );
  await contract.connect(aByRole.seller).safeTransferFrom(
    aByRole.seller.address,
    aByRole.luckyGuy.address,
    tokenId,
  );
  expect(contract.connect(aByRole.buyer).buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.seller.address,
    deadline,
    HALF_ETH,
    aByRole.secondarySale.address,
    openZig,
    { value : FIVE_ETH }
  ));
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.luckyGuy.address);
}

async function buyForFree(contract, accounts, domainName) {
  const a = await accountByRole(contract, accounts);
  const mintTx = await contract.mint(editionId, rank++);
  const tokenId = await tokenFromTx(mintTx);
  let balanceBuyer = await getBalance(a.buyer);
  const deadline = Date.now() + 600 * 1000;
  const contractAddr = await contract.getAddress();
  const { chainId } = await contract.runner.provider.getNetwork();
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    a.burnOperator,
    tokenId,
    ZERO_ETH,
    a.contractOwner.address,
    a.buyer.address,
    deadline,
    ZERO_ETH,
    a.secondarySale.address,
    chainId,
  );
  const buyTx = await contract.connect(a.buyer).buyAtPrice(
    tokenId,
    ZERO_ETH,
    a.contractOwner.address,
    deadline,
    ZERO_ETH,
    a.secondarySale.address,
    openZig,
    { value : 0 }
  );
  const cost = await costInEth(buyTx);
  balanceBuyer -= cost;
  owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.buyer.address);
  const newBalanceBuyer = await getBalance(a.buyer);
  assert.equal(balanceBuyer, newBalanceBuyer);
}

async function buyNonMinted(contract, accounts, domainName, payee) {
  const a = await accountByRole(contract, accounts);
  const tokenId = editionId * 2 ** 32 + rank++;
  const price = FIVE_ETH;
  const deadline = Date.now() + 600 * 1000;
  let balancePayee = await contract.runner.provider.getBalance(payee);
  const contractAddr = await contract.getAddress();
  const { chainId } = await contract.runner.provider.getNetwork();
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    a.burnOperator,
    tokenId,
    price,
    a.burnOperator.address,
    a.buyer.address,
    deadline,
    0,
    a.secondarySale.address,
    chainId,
  );
  const hashBytes = Buffer.from(hash.slice(2), 'hex');
  const recoveredAcct = ethers.verifyMessage(hashBytes, web3Sig);
  assert.equal(recoveredAcct, a.burnOperator.address);
  const buyTx = await contract.connect(a.buyer).buyAtPrice(
    tokenId,
    price,
    a.burnOperator.address,
    deadline,
    0,
    a.secondarySale.address,
    openZig,
    { value: price },
  );
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.buyer.address);
  balancePayee += FIVE_ETH;
  const newBalancePayee = await contract.runner.provider.getBalance(payee);
  assert.equal(newBalancePayee, balancePayee);
}

async function doNotBuyUnderprice(contract, accounts, domainName) {
  const deadline = Date.now() + 600 * 1000;
  const {
    tokenId,
    aByRole,
    contractAddr,
    chainId,
  } = await mintForContractOwner(contract, accounts);
  await contract.safeTransferFrom(
    aByRole.contractOwner.address,
    aByRole.seller.address,
    tokenId,
  );
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.seller.address,
    aByRole.buyer.address,
    deadline,
    0,
    aByRole.secondarySale.address,
    chainId,
  );
  expect(contract.connect(aByRole.seller).buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.seller.address,
    deadline,
    0,
    aByRole.secondarySale.address,
    openZig,
    { value : FOUR_ETH }
  )).to.be.reverted;
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.seller.address);
}

async function invalidCut(contract, accounts, domainName) {
  const deadline = Date.now() + 600 * 1000;
  const {
    tokenId,
    aByRole,
    contractAddr,
    chainId,
  } = await mintForContractOwner(contract, accounts);
  await contract.safeTransferFrom(
    aByRole.contractOwner.address,
    aByRole.seller.address,
    tokenId,
  );
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.seller.address,
    aByRole.buyer.address,
    deadline,
    THREE_ETH,
    aByRole.secondarySale.address,
    chainId,
  );
  expect(contract.connect(aByRole.buyer).buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.seller.address,
    deadline,
    THREE_ETH,
    aByRole.secondarySale.address,
    openZig,
    { value : FIVE_ETH },
  )).to.be.reverted;
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.seller.address);
}

async function pausedContract(contract, accounts, domainName) {
  const deadline = Date.now() + 599 * 1000;
  const {
    tokenId,
    aByRole,
    contractAddr,
    chainId,
  } = await mintForContractOwner(contract, accounts);
  await contract.pause();
  expect(contract.mint(editionId, rank + 1)).to.be.reverted;
  expect(contract.safeTransferFrom(
    aByRole.contractOwner.address, aByRole.seller.address, tokenId,
  )).to.be.reverted;
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contractAddr,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.contractOwner.address,
    aByRole.buyer.address,
    deadline,
    0,
    aByRole.secondarySale.address,
    chainId,
  );
  expect(contract.connect(aByRole.buyer).buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.contractOwner.address,
    deadline,
    0,
    aByRole.secondarySale.address,
    openZig,
    { value : FIVE_ETH }
  )).to.be.reverted;
  await contract.unpause();
}

module.exports = {
  mintOneItem,
  normalPurchase,
  cutOnSales,
  onSaleToBuy,
  notOwnedNoTransfer,
  oldOwnerToken,
  badBuyerToken,
  operatorTokenKOAfterTransfer,
  buyForFree,
  buyNonMinted,
  doNotBuyUnderprice,
  invalidCut,
  pausedContract,
};
