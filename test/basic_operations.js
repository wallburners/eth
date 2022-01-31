const truffleAssert = require('truffle-assertions');

const Wallburners = artifacts.require('Wallburners1_3');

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

async function accountByRole(accounts) {
  const wb = await Wallburners.deployed();
  const role = await wb.BURN_OPERATOR_ROLE.call();
  await wb.grantRole(role, accounts[1]);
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

async function mintForContractOwner(accounts) {
  const wb = await Wallburners.deployed();
  const a = await accountByRole(accounts);
  const mintTx = await wb.mint(editionId, rank++);
  const tokenId = tokenFromTx(mintTx);
  let owner = await wb.ownerOf(tokenId);
  assert.equal(owner, a.contractOwner);
  return {wb: wb, tokenId: tokenId, aByRole: a};
}

async function signPriceWithAccount(
  account, tokenId, price, owner, buyer, deadline, cutAmount, cutAccount,
) {
  const chainId = await web3.eth.getChainId();
  const hashedName = web3.utils.soliditySha3('Wallburners');
  const hashedVersion = web3.utils.soliditySha3({t: 'string', v: '1'});
  let typeHash = web3.utils.soliditySha3(
    "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
  );
  const domainHash = web3.utils.soliditySha3(
    {t: 'bytes32', v: typeHash},
    {t: 'bytes32', v: hashedName},
    {t: 'bytes32', v: hashedVersion},
    {t: 'uint256', v: chainId},
    {t: 'bytes32', v: web3.utils.padLeft(Wallburners.address, 64)},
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

contract('Wallburners', async accounts => {

  it('should mint one item', async () => {
    const wb = await Wallburners.deployed();
    const { burnOperator } = await accountByRole(accounts);
    const mintTx = await wb.methods['mint(uint64,uint32)'](
      editionId,
      rank++,
      {from: burnOperator}
    );
    const tokenId = tokenFromTx(mintTx);
    truffleAssert.eventEmitted(mintTx, 'Mint', (ev) => {
      return ev.tokenId == tokenId
        && ev.editionId == editionId && ev.rank == rank - 1;
    });
    const owner = await wb.ownerOf(tokenId);
    assert.equal(owner, burnOperator, 'Minted token not owned by minter.');
    const tokenURI = await wb.tokenURI(tokenId);
    const hexToken = web3.utils.padLeft(web3.utils.numberToHex(tokenId), 32);
    assert.equal(tokenURI, `https://wallburners.art/meta/${hexToken}`);
  });

  it('a normal purchase should work', async () => {
    const wb = await Wallburners.deployed();
    const a = await accountByRole(accounts);
    const price = FIVE_ETH;
    const mintTx = await wb.mint(editionId, rank++);
    const tokenId = tokenFromTx(mintTx);
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.contractOwner);
    const balanceSeller = await getBalance(owner);
    let balanceBuyer = await getBalance(a.buyer);
    const deadline = Date.now() + 600 * 1000;
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
      a.burnOperator,
      tokenId,
      price,
      owner,
      a.buyer,
      deadline,
      0,
      Wallburners.address,
    );
    const buyTx = await wb.buyAtPrice(
      tokenId,
      price,
      owner,
      deadline,
      0,
      Wallburners.address,
      openZig,
      {from: a.buyer, value : price}
    );
    const cost = await costInEth(buyTx);
    balanceBuyer = web3.utils.toBN(balanceBuyer).sub(cost);

    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.buyer);

    const balanceAfterBuyer = await getBalance(a.buyer);
    const balanceAfterSeller = await web3.eth.getBalance(a.contractOwner);
    assert.equal(balanceSeller.add(price).toString(), balanceAfterSeller,
                 'Unexpected balance for seller');
    assert.equal(balanceBuyer.sub(price).toString(), balanceAfterBuyer,
                 'Unexpected balance for buyer');
    // Now it's safe to initiate another transfer
    const xferBTx = await wb.transferFrom(owner, a.luckyGuy, tokenId,
                                          {from: owner});
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.luckyGuy);
  });

  it('cuts on sales', async () => {
    const wb = await Wallburners.deployed();
    const a = await accountByRole(accounts);
    const price = FIVE_ETH;
    const mintTx = await wb.mint(editionId, rank++);
    const tokenId = tokenFromTx(mintTx);
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.contractOwner);
    const balanceSeller = await getBalance(owner);
    let balanceBuyer = await getBalance(a.buyer);
    const balanceSecondary = await getBalance(a.secondarySale);
    const deadline = Date.now() + 600 * 1000;
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
      a.burnOperator,
      tokenId,
      price,
      owner,
      a.buyer,
      deadline,
      HALF_ETH,
      a.secondarySale,
    );
    const buyTx = await wb.buyAtPrice(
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

    owner = await wb.ownerOf(tokenId);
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
  });

  it('seller can put on sale buyer can buy', async () => {
    const wb = await Wallburners.deployed();
    const a = await accountByRole(accounts);
    const price = FIVE_ETH;
    const mintTx = await wb.mint(editionId, rank++);
    const tokenId = tokenFromTx(mintTx);
    await wb.safeTransferFrom(a.contractOwner, a.seller, tokenId);
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.seller);
    const deadline = Date.now() + 600 * 1000;
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
      a.burnOperator,
      tokenId,
      price,
      owner,
      a.buyer,
      deadline,
      0,
      Wallburners.address,
    );
    const buyTx = await wb.buyAtPrice(
      tokenId,
      price,
      owner,
      deadline,
      0,
      Wallburners.address,
      openZig,
      {from: a.buyer, value : price}
    );
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.buyer);
  })

  it('cannot transfer what you do not own', async () => {
    const { wb, tokenId, aByRole } = await mintForContractOwner(accounts);

    await truffleAssert.reverts(wb.transferFrom(
      aByRole.contractOwner,
      aByRole.luckyGuy,
      tokenId,
      {from: aByRole.buyer}
    ));
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, aByRole.contractOwner);
  });

  it('a sale token from previous owner is not valid', async () => {
    const deadline = Date.now() + 600 * 1000;
    const { wb, tokenId, aByRole } = await mintForContractOwner(accounts);
    await wb.safeTransferFrom(aByRole.contractOwner, aByRole.seller, tokenId);
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
      aByRole.burnOperator,
      tokenId,
      FIVE_ETH,
      aByRole.seller,
      aByRole.buyer,
      deadline,
      0,
      Wallburners.address,
    );
    await wb.safeTransferFrom(
      aByRole.seller,
      aByRole.luckyGuy,
      tokenId,
      {from: aByRole.seller}
    );
    await truffleAssert.reverts(wb.buyAtPrice(
      tokenId,
      FIVE_ETH,
      aByRole.seller,
      deadline,
      0,
      Wallburners.address,
      openZig,
      {from: aByRole.buyer, value : FIVE_ETH}
    ));
    const owner = await wb.ownerOf(tokenId);
    assert.equal(owner, aByRole.luckyGuy);
  });

  it('a sale token from a user cannot be used by someone else', async () => {
    const deadline = Date.now() + 600 * 1000;
    const { wb, tokenId, aByRole } = await mintForContractOwner(accounts);
    await wb.safeTransferFrom(aByRole.contractOwner, aByRole.seller, tokenId);
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
      aByRole.burnOperator,
      tokenId,
      FIVE_ETH,
      aByRole.seller,
      aByRole.buyer,
      deadline,
      0,
      Wallburners.address,
    );
    await truffleAssert.reverts(wb.buyAtPrice(
      tokenId,
      FIVE_ETH,
      aByRole.seller,
      deadline,
      0,
      Wallburners.address,
      openZig,
      {from: aByRole.luckyGuy, value : FIVE_ETH}
    ));
  });

  it('a sale token from operator becomes invalid on transfer', async () => {
    const deadline = Date.now() + 600 * 1000;
    const { wb, tokenId, aByRole } = await mintForContractOwner(accounts);
    await wb.safeTransferFrom(aByRole.contractOwner, aByRole.seller, tokenId);
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
      aByRole.burnOperator,
      tokenId,
      FIVE_ETH,
      aByRole.seller,
      aByRole.buyer,
      deadline,
      HALF_ETH,
      aByRole.secondarySale,
    );
    await wb.safeTransferFrom(
      aByRole.seller,
      aByRole.luckyGuy,
      tokenId,
      {from: aByRole.seller}
    );
    await truffleAssert.reverts(wb.buyAtPrice(
      tokenId,
      FIVE_ETH,
      aByRole.seller,
      deadline,
      HALF_ETH,
      aByRole.secondarySale,
      openZig,
      {from: aByRole.buyer, value : FIVE_ETH}
    ));
    const owner = await wb.ownerOf(tokenId);
    assert.equal(owner, aByRole.luckyGuy);
  });

  it('can buy for free (only pay gas)', async () => {
    const wb = await Wallburners.deployed();
    const a = await accountByRole(accounts);
    const mintTx = await wb.mint(editionId, rank++);
    const tokenId = tokenFromTx(mintTx);
    let balanceBuyer = await getBalance(a.buyer);
    const deadline = Date.now() + 600 * 1000;
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
      a.burnOperator,
      tokenId,
      ZERO_ETH,
      a.contractOwner,
      a.buyer,
      deadline,
      ZERO_ETH,
      a.secondarySale,
    );
    const buyTx = await wb.buyAtPrice(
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
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.buyer);
    const newBalanceBuyer = await getBalance(a.buyer);
    assert.equal(balanceBuyer.toString(), newBalanceBuyer.toString());
  });

  it('can buy a non-minted item', async () => {
    const wb = await Wallburners.deployed();
    const a = await accountByRole(accounts);
    const tokenId = editionId * 2 ** 32 + rank++;
    const price = FIVE_ETH;
    const deadline = Date.now() + 600 * 1000;
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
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
    const buyTx = await wb.buyAtPrice(
      tokenId,
      price,
      a.burnOperator,
      deadline,
      0,
      a.secondarySale,
      openZig,
      {from: a.buyer, value: price}
    );
    const owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.buyer);
  });

  it('cannot buy under price', async () => {
    const deadline = Date.now() + 600 * 1000;
    const { wb, tokenId, aByRole } = await mintForContractOwner(accounts);
    await wb.safeTransferFrom(aByRole.contractOwner, aByRole.seller, tokenId);
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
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
      wb.buyAtPrice(
      tokenId,
      FIVE_ETH,
      aByRole.seller,
      deadline,
      0,
      aByRole.secondarySale,
      openZig,
      {from: aByRole.buyer, value : FOUR_ETH}
    ));
    const owner = await wb.ownerOf(tokenId);
    assert.equal(owner, aByRole.seller);
  });

  it('60% cut is not valid', async () => {
    const deadline = Date.now() + 600 * 1000;
    const { wb, tokenId, aByRole } = await mintForContractOwner(accounts);
    await wb.safeTransferFrom(aByRole.contractOwner, aByRole.seller, tokenId);
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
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
      wb.buyAtPrice(
      tokenId,
      FIVE_ETH,
      aByRole.seller,
      deadline,
      THREE_ETH,
      aByRole.secondarySale,
      openZig,
      {from: aByRole.buyer, value : FIVE_ETH}
    ));
    const owner = await wb.ownerOf(tokenId);
    assert.equal(owner, aByRole.seller);
  });

  it('Paused contract should not allow anything', async () => {
    const deadline = Date.now() + 600 * 1000;
    const { wb, tokenId, aByRole } = await mintForContractOwner(accounts);
    await wb.pause();
    await truffleAssert.reverts(wb.mint(editionId, rank + 1));
    await truffleAssert.reverts(wb.safeTransferFrom(
      aByRole.contractOwner, aByRole.seller, tokenId,
    ));
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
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
      wb.buyAtPrice(
      tokenId,
      FIVE_ETH,
      aByRole.contractOwner,
      deadline,
      0,
      aByRole.secondarySale,
      openZig,
      {from: aByRole.buyer, value : FIVE_ETH}
    ));
    await wb.unpause();
  });
});
