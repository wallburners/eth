const { assert, expect } = require("chai");

const {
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
} = require('./utils.js');

const domainName = 'Wallburners';

describe('Wallburners', function() {
  let wb;
  let accounts;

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
  });

  it('should mint one item', async () => {
    const tokenId = await mintOneItem(wb, accounts);
    const tokenURI = await wb.tokenURI(tokenId);
    const hexToken = ethers.zeroPadValue(ethers.toBeHex(tokenId), 16);
    assert.equal(tokenURI, `https://wallburners.art/meta/${hexToken}`);
  });

  it('a normal purchase should work', async () => {
    await normalPurchase(wb, accounts, domainName);
  });

  it('cuts on sales', async () => {
    await cutOnSales(wb, accounts, domainName);
  });

  it('seller can put on sale buyer can buy', async () => {
    await onSaleToBuy(wb, accounts, domainName);
  });

  it('cannot transfer what you do not own', async () => {
    await notOwnedNoTransfer(wb, accounts);
  });

  it('a sale token from previous owner is not valid', async () => {
    await oldOwnerToken(wb, accounts, domainName);
  });

  it('a sale token from a user cannot be used by someone else', async () => {
    await badBuyerToken(wb, accounts, domainName);
  });

  it('a sale token from operator becomes invalid on transfer', async () => {
    await operatorTokenKOAfterTransfer(wb, accounts, domainName);
  });

  it('can buy for free (only pay gas)', async () => {
    await buyForFree(wb, accounts, domainName);
  });

  it('can buy a non-minted item', async () => {
    const payee = accounts[1];
    await buyNonMinted(wb, accounts, domainName, payee);
  });

  it('cannot buy under price', async () => {
    await doNotBuyUnderprice(wb, accounts, domainName);
  });

  it('60% cut is not valid', async () => {
    await invalidCut(wb, accounts, domainName);
  });

  it('Paused contract should not allow anything', async () => {
    await pausedContract(wb, accounts, domainName);
  });
});
