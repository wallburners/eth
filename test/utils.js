const truffleAssert = require('truffle-assertions');

const FIVE_ETH = web3.utils.toBN(web3.utils.toWei('5'));
const HALF_ETH = web3.utils.toBN(web3.utils.toWei('500', 'milliether'));
const THREE_ETH = web3.utils.toBN(web3.utils.toWei('3'));
const FOUR_ETH = web3.utils.toBN(web3.utils.toWei('4'));
const ZERO_ETH = web3.utils.toBN('0');

async function costInEth(txReceipt) {
  const gas = web3.utils.toBN(txReceipt.receipt.gasUsed);
  const tx = await web3.eth.getTransaction(txReceipt.tx);
  return web3.utils.toBN(tx.gasPrice).mul(gas);
}

async function getBalance(account) {
  let balance = web3.utils.toBN(await web3.eth.getBalance(account));
  return balance;
}

async function showBalance(account, name) {
  let balance = await getBalance(account);
  console.log((name ? name : account) + ` balance is : ${balance}`);
}

async function accountByRole(contract, accounts) {
  const role = await contract.BURN_OPERATOR_ROLE.call();
  await contract.grantRole(role, accounts[1]);
  return {
    contractOwner: accounts[0],
    burnOperator: accounts[1],
    buyer: accounts[2],
    seller: accounts[3],
    luckyGuy: accounts[4],
    secondarySale: accounts[5],
  };
}

function tokenFromTx(mintTx) {
  return mintTx.logs[0].args.tokenId.toNumber();
}

const editionId = 2;
let rank = 1;

async function mintForContractOwner(contract, accounts) {
  const aByRole = await accountByRole(contract, accounts);
  const mintTx = await contract.mint(editionId, rank++);
  const tokenId = tokenFromTx(mintTx);
  let owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.contractOwner);
  return {tokenId, aByRole};
}

async function signPriceWithAccount(
  domainName, contractAddress, account, tokenId, price, owner, buyer,
  deadline, cutAmount, cutAccount,
) {
  const chainId = await web3.eth.getChainId();
  const hashedName = web3.utils.soliditySha3(domainName);
  const hashedVersion = web3.utils.soliditySha3({t: 'string', v: '1'});
  let typeHash = web3.utils.soliditySha3(
    "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
  );
  const domainHash = web3.utils.soliditySha3(
    {t: 'bytes32', v: typeHash},
    {t: 'bytes32', v: hashedName},
    {t: 'bytes32', v: hashedVersion},
    {t: 'uint256', v: chainId},
    {t: 'bytes32', v: web3.utils.padLeft(contractAddress, 64)},
  );
  typeHash = web3.utils.soliditySha3("SP(uint256 tokenId,uint256 price,address owner,address buyer,uint256 deadline,uint256 cutAmount,address cutAccount)");
  const structHash = web3.utils.soliditySha3(
    {t: 'bytes32', v: typeHash},
    {t: 'uint256', v: tokenId},
    {t: 'uint256', v: price},
    {t: 'bytes32', v: web3.utils.padLeft(owner, 64)},
    {t: 'bytes32', v: web3.utils.padLeft(buyer, 64)},
    {t: 'uint256', v: deadline},
    {t: 'uint256', v: cutAmount},
    {t: 'bytes32', v: web3.utils.padLeft(cutAccount, 64)},
  );
  const hashTypedDataV4 = web3.utils.soliditySha3(
    {t: 'bytes', v: '0x1901'},
    {t: 'bytes32', v: domainHash},
    {t: 'bytes32', v: structHash},
  );
  const signature = await web3.eth.sign(hashTypedDataV4, account);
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
  const mintTx = await contract.methods['mint(uint64,uint32)'](
    editionId,
    rank++,
    {from: burnOperator}
  );
  const tokenId = tokenFromTx(mintTx);
  truffleAssert.eventEmitted(mintTx, 'Mint', (ev) => {
    return ev.tokenId == tokenId
      && ev.editionId == editionId && ev.rank == rank - 1;
  });
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, burnOperator, 'Minted token not owned by minter.');
  const tokenURI = await contract.tokenURI(tokenId);
  const hexToken = web3.utils.padLeft(web3.utils.numberToHex(tokenId), 32);
  assert.equal(tokenURI, `https://wallburners.art/meta/${hexToken}`);
}

async function normalPurchase(contract, accounts, domainName) {
  const a = await accountByRole(contract, accounts);
  const price = FIVE_ETH;
  const mintTx = await contract.mint(editionId, rank++);
  const tokenId = tokenFromTx(mintTx);
  let owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.contractOwner);
  const balanceSeller = await getBalance(owner);
  let balanceBuyer = await getBalance(a.buyer);
  const deadline = Date.now() + 600 * 1000;
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    a.burnOperator,
    tokenId,
    price,
    owner,
    a.buyer,
    deadline,
    0,
    contract.address,
  );
  const buyTx = await contract.buyAtPrice(
    tokenId,
    price,
    owner,
    deadline,
    0,
    contract.address,
    openZig,
    {from: a.buyer, value : price}
  );
  const cost = await costInEth(buyTx);
  balanceBuyer = web3.utils.toBN(balanceBuyer).sub(cost);

  owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.buyer);

  const balanceAfterBuyer = await getBalance(a.buyer);
  const balanceAfterSeller = await web3.eth.getBalance(a.contractOwner);
  assert.equal(balanceSeller.add(price).toString(), balanceAfterSeller,
               'Unexpected balance for seller');
  assert.equal(balanceBuyer.sub(price).toString(), balanceAfterBuyer,
               'Unexpected balance for buyer');
  // Now it's safe to initiate another transfer
  const xferBTx = await contract.transferFrom(owner, a.luckyGuy, tokenId,
                                              {from: owner});
  owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.luckyGuy);
}

async function cutOnSales(contract, accounts, domainName) {
  const a = await accountByRole(contract, accounts);
  const price = FIVE_ETH;
  const mintTx = await contract.mint(editionId, rank++);
  const tokenId = tokenFromTx(mintTx);
  let owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.contractOwner);
  const balanceSeller = await getBalance(owner);
  let balanceBuyer = await getBalance(a.buyer);
  const balanceSecondary = await getBalance(a.secondarySale);
  const deadline = Date.now() + 600 * 1000;
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    a.burnOperator,
    tokenId,
    price,
    owner,
    a.buyer,
    deadline,
    HALF_ETH,
    a.secondarySale,
  );
  const buyTx = await contract.buyAtPrice(
    tokenId,
    price,
    owner,
    deadline,
    HALF_ETH,
    a.secondarySale,
    openZig,
    {from: a.buyer, value : price}
  );
  const cost = await costInEth(buyTx);
  balanceBuyer = web3.utils.toBN(balanceBuyer).sub(cost);

  owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.buyer);

  const balanceAfterBuyer = await getBalance(a.buyer);
  const balanceAfterSeller = await web3.eth.getBalance(a.contractOwner);
  const balanceAfterSecondary = await web3.eth.getBalance(a.secondarySale);
  assert.equal(
    balanceSeller.add(price.divn(10).muln(9)).toString(),
    balanceAfterSeller,
    'Unexpected balance for seller',
  );
  assert.equal(
    balanceBuyer.sub(price).toString(),
    balanceAfterBuyer,
    'Unexpected balance for buyer',
  );
  assert.equal(
    balanceSecondary.add(price.divn(10)).toString(),
    balanceAfterSecondary,
    'Unexpected balance for account receiving cut'
  );
}

async function onSaleToBuy(contract, accounts, domainName) {
  const a = await accountByRole(contract, accounts);
  const price = FIVE_ETH;
  const mintTx = await contract.mint(editionId, rank++);
  const tokenId = tokenFromTx(mintTx);
  await contract.safeTransferFrom(a.contractOwner, a.seller, tokenId);
  let owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.seller);
  const deadline = Date.now() + 600 * 1000;
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    a.burnOperator,
    tokenId,
    price,
    owner,
    a.buyer,
    deadline,
    0,
    contract.address,
  );
  const buyTx = await contract.buyAtPrice(
    tokenId,
    price,
    owner,
    deadline,
    0,
    contract.address,
    openZig,
    {from: a.buyer, value : price}
  );
  owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.buyer);
}

async function notOwnedNoTransfer(contract, accounts) {
  const { tokenId, aByRole } = await mintForContractOwner(contract, accounts);

  await truffleAssert.reverts(contract.transferFrom(
    aByRole.contractOwner,
    aByRole.luckyGuy,
    tokenId,
    {from: aByRole.buyer}
  ));
  let owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.contractOwner);
}

async function oldOwnerToken(contract, accounts, domainName) {
  const deadline = Date.now() + 600 * 1000;
  const { tokenId, aByRole } = await mintForContractOwner(contract, accounts);
  await contract.safeTransferFrom(
    aByRole.contractOwner,
    aByRole.seller,
    tokenId,
  );
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    aByRole.buyer,
    deadline,
    0,
    contract.address,
  );
  await contract.safeTransferFrom(
    aByRole.seller,
    aByRole.luckyGuy,
    tokenId,
    {from: aByRole.seller}
  );
  await truffleAssert.reverts(contract.buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    deadline,
    0,
    contract.address,
    openZig,
    {from: aByRole.buyer, value : FIVE_ETH}
  ));
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.luckyGuy);
}

async function badBuyerToken(contract, accounts, domainName) {
  const deadline = Date.now() + 599 * 1000;
  const { tokenId, aByRole } = await mintForContractOwner(contract, accounts);
  await contract.safeTransferFrom(
    aByRole.contractOwner,
    aByRole.seller,
    tokenId,
  );
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    aByRole.buyer,
    deadline,
    0,
    contract.address,
  );
  await truffleAssert.reverts(contract.buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    deadline,
    0,
    contract.address,
    openZig,
    {from: aByRole.luckyGuy, value : FIVE_ETH}
  ));
}

async function operatorTokenKOAfterTransfer(contract, accounts, domainName) {
  const deadline = Date.now() + 600 * 1000;
  const { tokenId, aByRole } = await mintForContractOwner(contract, accounts);
  await contract.safeTransferFrom(
    aByRole.contractOwner,
    aByRole.seller,
    tokenId,
  );
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    aByRole.buyer,
    deadline,
    HALF_ETH,
    aByRole.secondarySale,
  );
  await contract.safeTransferFrom(
    aByRole.seller,
    aByRole.luckyGuy,
    tokenId,
    {from: aByRole.seller}
  );
  await truffleAssert.reverts(contract.buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    deadline,
    HALF_ETH,
    aByRole.secondarySale,
    openZig,
    {from: aByRole.buyer, value : FIVE_ETH}
  ));
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.luckyGuy);
}

async function buyForFree(contract, accounts, domainName) {
  const a = await accountByRole(contract, accounts);
  const mintTx = await contract.mint(editionId, rank++);
  const tokenId = tokenFromTx(mintTx);
  let balanceBuyer = await getBalance(a.buyer);
  const deadline = Date.now() + 600 * 1000;
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    a.burnOperator,
    tokenId,
    ZERO_ETH,
    a.contractOwner,
    a.buyer,
    deadline,
    ZERO_ETH,
    a.secondarySale,
  );
  const buyTx = await contract.buyAtPrice(
    tokenId,
    ZERO_ETH,
    a.contractOwner,
    deadline,
    ZERO_ETH,
    a.secondarySale,
    openZig,
    {from: a.buyer, value : 0}
  );
  const cost = await costInEth(buyTx);
  balanceBuyer = web3.utils.toBN(balanceBuyer).sub(cost);
  owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.buyer);
  const newBalanceBuyer = await getBalance(a.buyer);
  assert.equal(balanceBuyer.toString(), newBalanceBuyer.toString());
}

async function buyNonMinted(contract, accounts, domainName, payee) {
  const a = await accountByRole(contract, accounts);
  const tokenId = editionId * 2 ** 32 + rank++;
  const price = FIVE_ETH;
  const deadline = Date.now() + 600 * 1000;
  let balancePayee = await getBalance(payee);
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    a.burnOperator,
    tokenId,
    price,
    a.burnOperator,
    a.buyer,
    deadline,
    0,
    a.secondarySale,
  );
  const recoveredAcct = web3.eth.accounts.recover(hash, web3Sig);
  assert.equal(recoveredAcct, a.burnOperator);
  const buyTx = await contract.buyAtPrice(
    tokenId,
    price,
    a.burnOperator,
    deadline,
    0,
    a.secondarySale,
    openZig,
    {from: a.buyer, value: price}
  );
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, a.buyer);
  balancePayee = web3.utils.toBN(balancePayee).add(FIVE_ETH);
  let newBalancePayee = await getBalance(payee);
  assert.equal(newBalancePayee.toString(), balancePayee.toString());
}

async function doNotBuyUnderprice(contract, accounts, domainName) {
  const deadline = Date.now() + 600 * 1000;
  const { tokenId, aByRole } = await mintForContractOwner(contract, accounts);
  await contract.safeTransferFrom(
    aByRole.contractOwner,
    aByRole.seller,
    tokenId,
  );
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    aByRole.buyer,
    deadline,
    0,
    aByRole.secondarySale,
  );
  await truffleAssert.reverts(
    contract.buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    deadline,
    0,
    aByRole.secondarySale,
    openZig,
    {from: aByRole.buyer, value : FOUR_ETH}
  ));
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.seller);
}

async function invalidCut(contract, accounts, domainName) {
  const deadline = Date.now() + 600 * 1000;
  const { tokenId, aByRole } = await mintForContractOwner(contract, accounts);
  await contract.safeTransferFrom(
    aByRole.contractOwner,
    aByRole.seller,
    tokenId,
  );
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    aByRole.buyer,
    deadline,
    THREE_ETH,
    aByRole.secondarySale,
  );
  await truffleAssert.reverts(
    contract.buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.seller,
    deadline,
    THREE_ETH,
    aByRole.secondarySale,
    openZig,
    {from: aByRole.buyer, value : FIVE_ETH}
  ));
  const owner = await contract.ownerOf(tokenId);
  assert.equal(owner, aByRole.seller);
}

async function pausedContract(contract, accounts, domainName) {
  const deadline = Date.now() + 599 * 1000;
  const { tokenId, aByRole } = await mintForContractOwner(contract, accounts);
  await contract.pause();
  await truffleAssert.reverts(contract.mint(editionId, rank + 1));
  await truffleAssert.reverts(contract.safeTransferFrom(
    aByRole.contractOwner, aByRole.seller, tokenId,
  ));
  const {hash, web3Sig, openZig} = await signPriceWithAccount(
    domainName,
    contract.address,
    aByRole.burnOperator,
    tokenId,
    FIVE_ETH,
    aByRole.contractOwner,
    aByRole.buyer,
    deadline,
    0,
    aByRole.secondarySale,
  );
  await truffleAssert.reverts(
    contract.buyAtPrice(
    tokenId,
    FIVE_ETH,
    aByRole.contractOwner,
    deadline,
    0,
    aByRole.secondarySale,
    openZig,
    {from: aByRole.buyer, value : FIVE_ETH}
  ));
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
