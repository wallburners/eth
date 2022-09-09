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
const contractName = 'Perrotin';

contract('PersonalNFT', async accounts => {

  it('should mint one item', async () => {
    const pnft = await PersonalNFT.deployed();
    const tokenId = await mintOneItem(pnft, accounts);
    const tokenURI = await pnft.tokenURI(tokenId);
    const hexToken = web3.utils.padLeft(web3.utils.numberToHex(tokenId), 32);
    assert.strictEqual(
      tokenURI,
      `https://perrotin.com/meta/${contractName}/${hexToken}`
    );
  });

  it('a normal purchase should work', async () => {
    const pnft = await PersonalNFT.deployed();
    await normalPurchase(pnft, accounts, contractName);
  });

  it('cuts on sales', async () => {
    const pnft = await PersonalNFT.deployed();
    await cutOnSales(pnft, accounts, contractName);
  });

  it('seller can put on sale buyer can buy', async () => {
    const pnft = await PersonalNFT.deployed();
    await onSaleToBuy(pnft, accounts, contractName);
  });

  it('cannot transfer what you do not own', async () => {
    const pnft = await PersonalNFT.deployed();
    await notOwnedNoTransfer(pnft, accounts);
  });

  it('a sale token from previous owner is not valid', async () => {
    const pnft = await PersonalNFT.deployed();
    await oldOwnerToken(pnft, accounts, contractName);
  });

  it('a sale token from a user cannot be used by someone else', async () => {
    const pnft = await PersonalNFT.deployed();
    await badBuyerToken(pnft, accounts, contractName);
  });

  it('a sale token from operator becomes invalid on transfer', async () => {
    const pnft = await PersonalNFT.deployed();
    await operatorTokenKOAfterTransfer(pnft, accounts, contractName);
  });

  it('can buy for free (only pay gas)', async () => {
    const pnft = await PersonalNFT.deployed();
    await buyForFree(pnft, accounts, contractName);
  });

  it('can buy a non-minted item', async () => {
    const pnft = await PersonalNFT.deployed();
    const payee = '0x884B77770b64af1e9b3D0D637cFea1C60f6fB645';
    await buyNonMinted(pnft, accounts, contractName, payee);
  });

  it('cannot buy under price', async () => {
    const pnft = await PersonalNFT.deployed();
    await doNotBuyUnderprice(pnft, accounts, contractName);
  });

  it('60% cut is not valid', async () => {
    const pnft = await PersonalNFT.deployed();
    await invalidCut(pnft, accounts, contractName);
  });

  it('Paused contract should not allow anything', async () => {
    const pnft = await PersonalNFT.deployed();
    await pausedContract(pnft, accounts, contractName);
  });

  it('Contract meta information URI', async () => {
    const pnft = await PersonalNFT.deployed();
    const contractURI = await pnft.contractURI();
    assert.strictEqual(
      contractURI,
      `https://perrotin.com/metacontract/${contractName}`
    );
  });
});
