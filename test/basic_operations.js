const truffleAssert = require('truffle-assertions');

const Wallburners = artifacts.require('Wallburners');

const FIVE_ETH = web3.utils.toBN(web3.utils.toWei('5'));

async function costInEth(txReceipt) {
  const gas = web3.utils.toBN(txReceipt.receipt.gasUsed);
  const tx = await web3.eth.getTransaction(txReceipt.tx);
  return web3.utils.toBN(tx.gasPrice).mul(gas);
}

async function showBalance(account, name) {
  let balance = web3.utils.toBN(await web3.eth.getBalance(account));
  console.log((name ? name : account) + ` balance is : ${balance}`);
}

async function mintForAccount0(accounts) {
  const wb = await Wallburners.deployed();
  const mintTx = await wb.mint(2, 2);
  const tokenId = mintTx.logs[0].args.tokenId.toNumber();
  let owner = await wb.ownerOf(tokenId);
  assert.equal(owner, accounts[0]);
  return {wb: wb, tokenId: tokenId};
}

contract('Wallburners', async accounts => {

  it('should mint one item', async () => {
    const wb = await Wallburners.deployed();
    const supplyBefore = await wb.totalSupply();
    const mintTx = await wb.mint(2, 3);
    const tokenId = mintTx.logs[0].args.tokenId.toNumber();
    truffleAssert.eventEmitted(mintTx, 'Mint', (ev) => {
      return ev.tokenId == tokenId && ev.editionId == 2 && ev.rank == 3;
    });
    const supplyAfter = await wb.totalSupply();
    assert.equal(supplyAfter.toNumber(), supplyBefore.toNumber() + 1,
	         'Token was not minted');
    const owner = await wb.ownerOf(supplyAfter);
    assert.equal(owner, accounts[0], 'Minted token not owned by minter.');
  });

  it('mint with price puts on sale', async () => {
    const wb = await Wallburners.deployed();
    let price = FIVE_ETH;
    const mintTx = await wb.mint(2, 4, price);
    const tokenId = mintTx.logs[0].args.tokenId.toNumber();
    truffleAssert.eventEmitted(mintTx, 'OnSale', (ev) => {
      return ev.tokenId == tokenId && price.eq(ev.salePrice);
    });
  });


  it('a normal transfer should work', async () => {
    const wb = await Wallburners.deployed();
    let price = FIVE_ETH;
    const mintTx = await wb.mint(2, 5, price);
    const tokenId = mintTx.logs[0].args.tokenId.toNumber();
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[0]);
    let balanceSeller = web3.utils.toBN(await web3.eth.getBalance(accounts[0]));
    let balanceBuyer = web3.utils.toBN(await web3.eth.getBalance(accounts[1]));
    const buyTx = await wb.buy(tokenId, {from: accounts[1], value : price});
    let cost = await costInEth(buyTx);
    balanceBuyer = web3.utils.toBN(balanceBuyer).sub(cost);

    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[1]);

    let balanceAfterBuyer = await web3.eth.getBalance(accounts[1]);
    let balanceAfterSeller = await web3.eth.getBalance(accounts[0]);
    assert.equal(balanceSeller.add(price).toString(), balanceAfterSeller,
                 'Unexpected balance for seller');
    assert.equal(balanceBuyer.sub(price).toString(), balanceAfterBuyer,
                 'Unexpected balance for buyer');
    // Now it's safe to initiate another transfer
    const xferBTx = await wb.transferFrom(accounts[1], accounts[2], tokenId,
                                          {from: accounts[1]});
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[2]);
  });

  it('cannot transfer what you do not own', async () => {
    const { wb, tokenId } = await mintForAccount0(accounts);
    truffleAssert.reverts(wb.transferFrom(accounts[0], accounts[2], tokenId,
                                          {from: accounts[1]}));
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[0]);
  });

  it('cannot transfer when on sale', async () => {
    const { wb, tokenId } = await mintForAccount0(accounts);
    await wb.putOnSale(tokenId, FIVE_ETH);
    truffleAssert.reverts(wb.transferFrom(accounts[0], accounts[2], tokenId));
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[0]);
    const stopSaleTx = await wb.stopSale(tokenId);
    truffleAssert.eventEmitted(stopSaleTx, 'StopSale', (ev) => {
      return ev.tokenId == tokenId;
    });
    await wb.transferFrom(accounts[0], accounts[2], tokenId);
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[2]);
  });

  it('can buy for free (only pay gas)', async () => {
    const wb = await Wallburners.deployed();
    let price = FIVE_ETH;
    const mintTx = await wb.mint(2, 6, 0);
    const tokenId = mintTx.logs[0].args.tokenId.toNumber();
    let balanceSeller = web3.utils.toBN(await web3.eth.getBalance(accounts[0]));
    let balanceBuyer = web3.utils.toBN(await web3.eth.getBalance(accounts[1]));
    const buyTx = await wb.buy(tokenId, {from: accounts[1], value : 0});
    truffleAssert.eventEmitted(buyTx, 'StopSale', (ev) => {
      return ev.tokenId == tokenId;
    });
    let cost = await costInEth(buyTx);
    balanceBuyer = web3.utils.toBN(balanceBuyer).sub(cost);
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[1]);
  });

  it('only owner and operator can put on sale', async () => {
    const { wb, tokenId } = await mintForAccount0(accounts);
    await wb.transferFrom(accounts[0], accounts[2], tokenId);
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[2]);
    await wb.putOnSale(tokenId, FIVE_ETH);
    truffleAssert.reverts(wb.putOnSale(tokenId, FIVE_ETH, {from: accounts[1]}));
    await wb.putOnSale(tokenId, 0, {from: accounts[2]});
  });

});
