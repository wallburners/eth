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

const PersonalNFT = artifacts.require('PersonalNFT');
const domainName = 'Damove';

contract('PersonalNFT', async accounts => {

  it('should mint one item', async () => {
    const pnft = await PersonalNFT.deployed();
    await mintOneItem(pnft, accounts);
  });

  it('a normal purchase should work', async () => {
    const pnft = await PersonalNFT.deployed();
    await normalPurchase(pnft, accounts, domainName);
  });

  it('cuts on sales', async () => {
    const pnft = await PersonalNFT.deployed();
    await cutOnSales(pnft, accounts, domainName);
  });

  it('seller can put on sale buyer can buy', async () => {
    const pnft = await PersonalNFT.deployed();
    await onSaleToBuy(pnft, accounts, domainName);
  });

  it('cannot transfer what you do not own', async () => {
    const pnft = await PersonalNFT.deployed();
    await notOwnedNoTransfer(pnft, accounts);
  });

  it('a sale token from previous owner is not valid', async () => {
    const pnft = await PersonalNFT.deployed();
    await oldOwnerToken(pnft, accounts, domainName);
  });

  it('a sale token from a user cannot be used by someone else', async () => {
    const pnft = await PersonalNFT.deployed();
    await badBuyerToken(pnft, accounts, domainName);
  });

  it('a sale token from operator becomes invalid on transfer', async () => {
    const pnft = await PersonalNFT.deployed();
    await operatorTokenKOAfterTransfer(pnft, accounts, domainName);
  });

  it('can buy for free (only pay gas)', async () => {
    const pnft = await PersonalNFT.deployed();
    await buyForFree(pnft, accounts, domainName);
  });

  it('can buy a non-minted item', async () => {
    const pnft = await PersonalNFT.deployed();
    const payee = '0x884B77770b64af1e9b3D0D637cFea1C60f6fB645';
    await buyNonMinted(pnft, accounts, domainName, payee);
  });

  it('cannot buy under price', async () => {
    const pnft = await PersonalNFT.deployed();
    await doNotBuyUnderprice(pnft, accounts, domainName);
  });

  it('60% cut is not valid', async () => {
    const pnft = await PersonalNFT.deployed();
    await invalidCut(pnft, accounts, domainName);
  });

  it('Paused contract should not allow anything', async () => {
    const pnft = await PersonalNFT.deployed();
    await pausedContract(pnft, accounts, domainName);
  });

  it('Contract meta information URI', async () => {
    const pnft = await PersonalNFT.deployed();
    const contractURI = await pnft.contractURI();
    assert.strictEqual(contractURI, 'https://wallburners.art/contract/Damove');
  });
});
