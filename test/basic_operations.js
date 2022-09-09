const truffleAssert = require('truffle-assertions');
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

const Wallburners = artifacts.require('Wallburners1_3');
const domainName = 'Wallburners';

contract('Wallburners', async accounts => {

  it('should mint one item', async () => {
    const wb = await Wallburners.deployed();
    const tokenId = await mintOneItem(wb, accounts);
    const tokenURI = await wb.tokenURI(tokenId);
    const hexToken = web3.utils.padLeft(web3.utils.numberToHex(tokenId), 32);
    assert.equal(tokenURI, `https://wallburners.art/meta/${hexToken}`);
  });

  it('a normal purchase should work', async () => {
    const wb = await Wallburners.deployed();
    await normalPurchase(wb, accounts, domainName);
  });

  it('cuts on sales', async () => {
    const wb = await Wallburners.deployed();
    await cutOnSales(wb, accounts, domainName);
  });

  it('seller can put on sale buyer can buy', async () => {
    const wb = await Wallburners.deployed();
    await onSaleToBuy(wb, accounts, domainName);
  });

  it('cannot transfer what you do not own', async () => {
    const wb = await Wallburners.deployed();
    await notOwnedNoTransfer(wb, accounts);
  });

  it('a sale token from previous owner is not valid', async () => {
    const wb = await Wallburners.deployed();
    await oldOwnerToken(wb, accounts, domainName);
  });

  it('a sale token from a user cannot be used by someone else', async () => {
    const wb = await Wallburners.deployed();
    await badBuyerToken(wb, accounts, domainName);
  });

  it('a sale token from operator becomes invalid on transfer', async () => {
    const wb = await Wallburners.deployed();
    await operatorTokenKOAfterTransfer(wb, accounts, domainName);
  });

  it('can buy for free (only pay gas)', async () => {
    const wb = await Wallburners.deployed();
    await buyForFree(wb, accounts, domainName);
  });

  it('can buy a non-minted item', async () => {
    const wb = await Wallburners.deployed();
    const payee = accounts[1];
    await buyNonMinted(wb, accounts, domainName, payee);
  });

  it('cannot buy under price', async () => {
    const wb = await Wallburners.deployed();
    await doNotBuyUnderprice(wb, accounts, domainName);
  });

  it('60% cut is not valid', async () => {
    const wb = await Wallburners.deployed();
    await invalidCut(wb, accounts, domainName);
  });

  it('Paused contract should not allow anything', async () => {
    const wb = await Wallburners.deployed();
    await pausedContract(wb, accounts, domainName);
  });
});
