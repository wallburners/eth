const Wallburners = artifacts.require("Wallburners");

async function costInEth(txReceipt) {
  const gas = web3.utils.toBN(txReceipt.receipt.gasUsed);
  const tx = await web3.eth.getTransaction(txReceipt.tx);
  return web3.utils.toBN(tx.gasPrice).mul(gas);
}

async function showBalance(account, name) {
  let balance = web3.utils.toBN(await web3.eth.getBalance(account));
  console.log((name ? name : account) + ' balance is : ' + balance);
}


contract("Wallburners", async accounts => {

  it("should mint one item", async () => {
    const wb = await Wallburners.deployed();
    const supplyBefore = await wb.totalSupply();
    const mintTx = await wb.mint();
    const supplyAfter = await wb.totalSupply();
    assert.equal(supplyAfter.toNumber(), supplyBefore.toNumber() + 1,
	         "Token was not minted");
    const owner = await wb.ownerOf(supplyAfter);
    assert.equal(owner, accounts[0], "Minted token not owned by minter.");
  });

  it("A normal transfer should work", async () => {
    const wb = await Wallburners.deployed();
    const mintTx = await wb.mint();
    const tokenId = mintTx.logs[0].args.tokenId.toNumber();
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[0]);
    let balanceSeller = web3.utils.toBN(await web3.eth.getBalance(accounts[0]));
    let balanceBuyer = web3.utils.toBN(await web3.eth.getBalance(accounts[1]));
    let price = web3.utils.toBN(web3.utils.toWei('5'));
    let val = price.add(web3.utils.toWei(web3.utils.toBN('0'), 'wei'));

    const buyTx = await wb.buy(tokenId, price,
                               {from: accounts[1], value : price});
    let cost = await costInEth(buyTx);
    balanceBuyer = web3.utils.toBN(balanceBuyer).sub(cost);

    const xferATx = await wb.transferFrom(accounts[0], accounts[1], tokenId);
    cost = await costInEth(xferATx);
    balanceSeller = web3.utils.toBN(balanceSeller).sub(cost);

    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[1]);
    const confRecTx = await wb.confirmReceipt(tokenId, {from: accounts[1]});
    cost = await costInEth(confRecTx);
    balanceBuyer = balanceBuyer.sub(cost);
    const confDelTx = await wb.confirmDelete(tokenId, {from: accounts[0]});
    cost = await costInEth(confDelTx);
    balanceSeller = balanceSeller.sub(cost);
    let balanceAfterBuyer = await web3.eth.getBalance(accounts[1]);
    let balanceAfterSeller = await web3.eth.getBalance(accounts[0]);
    assert.equal(balanceSeller.add(price).toString(), balanceAfterSeller,
                 "Unexpected balance for seller");
    assert.equal(balanceBuyer.sub(val).toString(), balanceAfterBuyer,
                 "Unexpected balance for buyer");
    // Now it's safe to initiate another transfer
    const xferBTx = await wb.transferFrom(accounts[1], accounts[2], tokenId,
                                          {from: accounts[1]});
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[2]);
  });

  it("A transfer on opensea with a nice guy should work", async () => {
    const wb = await Wallburners.deployed();
    const mintTx = await wb.mint();
    const tokenId = mintTx.logs[0].args.tokenId.toNumber();
    const xferATx = await wb.transferFrom(accounts[0], accounts[1], tokenId);
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[1]);
    const confRecTx = await wb.confirmReceipt(tokenId, {from: accounts[1]});
    const confDelTx = await wb.confirmDelete(tokenId, {from: accounts[0]});
    // Now it's safe to initiate another transfer
    const xferBTx = await wb.transferFrom(accounts[1], accounts[2], tokenId,
                                          {from: accounts[1]});
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, accounts[2]);
  });
});
