const Wallburners = artifacts.require("Wallburners1_2");
const ExtMarketplace = artifacts.require("ExtMarketplace");

async function costInEth(txReceipt) {
  const gas = web3.utils.toBN(txReceipt.receipt.gasUsed);
  const tx = await web3.eth.getTransaction(txReceipt.tx);
  return web3.utils.toBN(tx.gasPrice).mul(gas);
}

async function showBalance(account, name) {
  let balance = web3.utils.toBN(await web3.eth.getBalance(account));
  console.log((name ? name : account) + ' balance is : ' + balance);
}


contract("ExtMarketplace", async accounts => {

  it("A normal transfer should work", async () => {
    const wb = await Wallburners.deployed();
    const opensea = await ExtMarketplace.deployed();
    const mintTx = await wb.mint(3, 2);
    const tokenId = mintTx.logs[0].args.tokenId.toNumber();
    const buyer = accounts[1];
    const seller = accounts[0];
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, seller);
    let balanceSeller = web3.utils.toBN(await web3.eth.getBalance(seller));
    let balanceBuyer = web3.utils.toBN(await web3.eth.getBalance(buyer));
    const price = web3.utils.toBN(web3.utils.toWei('5'));
    const val = price.add(web3.utils.toWei(web3.utils.toBN('0'), 'wei'));
    const appTx = await wb.approve(opensea.address, tokenId, {from: owner});
    const costApp = await costInEth(appTx);

    const buyTx = await opensea.buyFrom(seller, tokenId,
	                                {from: buyer, value : price});
    const cost = await costInEth(buyTx);
    balanceBuyer = web3.utils.toBN(balanceBuyer).sub(cost);
    balanceSeller = web3.utils.toBN(balanceSeller).sub(costApp);

    let balanceAfterBuyer = await web3.eth.getBalance(buyer);
    let balanceAfterSeller = await web3.eth.getBalance(owner);
    assert.equal(balanceSeller.add(price).toString(), balanceAfterSeller,
                 "Unexpected balance for seller");
    assert.equal(balanceBuyer.sub(val).toString(), balanceAfterBuyer,
                 "Unexpected balance for buyer");
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, buyer);
  });

});
