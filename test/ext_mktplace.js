const { assert } = require('chai');

async function costInEth(tx) {
  const txReceipt = await tx.wait();
  const res = txReceipt.fee;
  return res;
}

async function getBalance(signer) {
  const res = await signer.provider.getBalance(signer);
  return res;
}

describe("ExtMarketplace", async () => {
  let wb, accounts, opensea;

  before(async () => {
    accounts = await ethers.getSigners();
    let factory = await ethers.deployContract("WBLibrary2");
    const WBLibrary2 = await factory.waitForDeployment();
    factory = await ethers.getContractFactory("Wallburners1_3", {
      libraries: {
        WBLibrary2: await WBLibrary2.getAddress(),
      }
    });
    wb = await (await upgrades.deployProxy(
      factory,
      [],
      { unsafeAllow: ["external-library-linking"] },
    )).waitForDeployment();
    factory = await ethers.deployContract(
      "ExtMarketplace",
      [await wb.getAddress()],
    );
    opensea = await factory.waitForDeployment();
  });

  it("A normal transfer should work", async () => {
    const mintTx = await wb.mint(3, 2);
    const tokenId = (await mintTx.wait()).logs[0].args[0];
    const buyer = accounts[1];
    const seller = accounts[0];
    let owner = await wb.ownerOf(tokenId);
    assert.equal(owner, seller.address);
    let balanceSeller = await getBalance(seller);
    let balanceBuyer = await getBalance(buyer);
    const price = ethers.parseUnits('5');
    const appTx = await wb.connect(seller).approve(
      await opensea.getAddress(),
      tokenId,
    );
    const costApp = await costInEth(appTx);

    const buyTx = await opensea.connect(buyer).buyFrom(
      seller,
      tokenId,
      { value: price },
    );
    const cost = await costInEth(buyTx);
    balanceBuyer -= cost;
    balanceSeller -= costApp;

    const balanceAfterBuyer = await getBalance(buyer);
    const balanceAfterSeller = await getBalance(seller);
    assert.equal(balanceSeller + price, balanceAfterSeller);
    assert.equal(balanceBuyer - price, balanceAfterBuyer);
    owner = await wb.ownerOf(tokenId);
    assert.equal(owner, buyer.address);
  });

});
