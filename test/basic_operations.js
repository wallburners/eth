const truffleAssert = require('truffle-assertions');

const Wallburners = artifacts.require('Wallburners');

const FIVE_ETH = web3.utils.toBN(web3.utils.toWei('5'));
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

async function signPriceWithAccount(account, tokenId, price, deadline) {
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
  typeHash = web3.utils.soliditySha3("SP(uint256 tokenId,uint256 price,uint256 deadline)");
  const structHash = web3.utils.soliditySha3(
    {t: 'bytes32', v: typeHash},
    {t: 'uint256', v: tokenId},
    {t: 'uint256', v: price},
    {t: 'uint256', v: deadline},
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
  return [ hashTypedDataV4, signature, openZeppelinSig ];
}

contract('Wallburners', async accounts => {

  it('should mint one item', async () => {
    const wb = await Wallburners.deployed();
    const supplyBefore = await wb.totalSupply();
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
    const supplyAfter = await wb.totalSupply();
    assert.equal(supplyAfter.toNumber(), supplyBefore.toNumber() + 1,
	         'Token was not minted');
    const owner = await wb.ownerOf(tokenId);
    assert.equal(owner, burnOperator, 'Minted token not owned by minter.');
  });

  it('mint with price puts on sale', async () => {
    const wb = await Wallburners.deployed();
    let price = FIVE_ETH;
    const mintTx = await wb.mint(editionId, rank++, price);
    const tokenId = tokenFromTx(mintTx);
    truffleAssert.eventEmitted(mintTx, 'OnSale', (ev) => {
      return ev.tokenId == tokenId && price.eq(ev.salePrice);
    });
  });


  it('a normal transfer should work', async () => {
    const wb = await Wallburners.deployed();
    const a = await accountByRole(accounts);
    let price = FIVE_ETH;
    const mintTx = await wb.mint(editionId, rank++, price);
    const tokenId = tokenFromTx(mintTx);
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.contractOwner);
    let balanceSeller = await getBalance(owner);
    let balanceBuyer = await getBalance(a.buyer);
    const buyTx = await wb.buy(tokenId, {from: a.buyer, value : price});
    let cost = await costInEth(buyTx);
    balanceBuyer = web3.utils.toBN(balanceBuyer).sub(cost);

    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.buyer);

    let balanceAfterBuyer = await getBalance(a.buyer);
    let balanceAfterSeller = await web3.eth.getBalance(a.contractOwner);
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

  it('cannot transfer what you do not own', async () => {
    const { wb, tokenId, aByRole } = await mintForContractOwner(accounts);

    truffleAssert.reverts(wb.transferFrom(
      aByRole.contractOwner,
      aByRole.luckyGuy,
      tokenId,
      {from: aByRole.buyer}
    ));
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, aByRole.contractOwner);
  });

  it('cannot transfer when on sale', async () => {
    const { wb, tokenId, aByRole } = await mintForContractOwner(accounts);
    await wb.putOnSale(tokenId, FIVE_ETH);
    truffleAssert.reverts(wb.transferFrom(
      aByRole.contractOwner,
      aByRole.luckyGuy,
      tokenId
    ));
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, aByRole.contractOwner);
    const stopSaleTx = await wb.stopSale(tokenId);
    truffleAssert.eventEmitted(stopSaleTx, 'StopSale', (ev) => {
      return ev.tokenId == tokenId;
    });
    await wb.transferFrom( aByRole.contractOwner, aByRole.luckyGuy, tokenId);
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, aByRole.luckyGuy);
  });

  it('can buy for free (only pay gas)', async () => {
    const wb = await Wallburners.deployed();
    const a = await accountByRole(accounts);
    const mintTx = await wb.mint(editionId, rank++, 0);
    const tokenId = tokenFromTx(mintTx);
    let balanceBuyer = await getBalance(a.buyer);
    const buyTx = await wb.buy(tokenId, {from: a.buyer, value : 0});
    truffleAssert.eventEmitted(buyTx, 'StopSale', (ev) => {
      return ev.tokenId == tokenId;
    });
    const cost = await costInEth(buyTx);
    balanceBuyer = web3.utils.toBN(balanceBuyer).sub(cost);
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.buyer);
    const newBalanceBuyer = await getBalance(a.buyer);
    assert.equal(balanceBuyer.toString(), newBalanceBuyer.toString());
  });

  it('only owner and operator can put on sale', async () => {
    const { wb, tokenId, aByRole } = await mintForContractOwner(accounts);
    await wb.transferFrom(aByRole.contractOwner, aByRole.luckyGuy, tokenId);
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, aByRole.luckyGuy);
    await wb.putOnSale(tokenId, FIVE_ETH, {from: aByRole.burnOperator});
    truffleAssert.reverts(wb.putOnSale(
      tokenId,
      FIVE_ETH,
      {from: aByRole.buyer}
    ));
    await wb.putOnSale(tokenId, 0, {from: owner});
  });

  it('can buy a non-minted item', async () => {
    const wb = await Wallburners.deployed();
    const a = await accountByRole(accounts);
    const tokenId = editionId * 2 ** 32 + rank++;
    const price = FIVE_ETH;
    const deadline = Date.now() + 600 * 1000;
    const [hash, web3Sig, openZig] = await signPriceWithAccount(
      a.burnOperator,
      tokenId,
      price,
      deadline
    );
    const recoveredAcct = web3.eth.accounts.recover(hash, web3Sig);
    assert.equal(recoveredAcct, a.burnOperator);
    const buyTx = await wb.buyAtPrice(
      tokenId,
      price,
      deadline,
      openZig,
      {from: a.buyer, value: price}
    );
    const owner = await wb.ownerOf(tokenId);
    assert.equal(owner, a.buyer);
  });

});
