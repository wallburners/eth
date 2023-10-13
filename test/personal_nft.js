const { assert } = require('chai');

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

describe('PersonalNFT', async () => {
  let pnft;
  let accounts;
  const payee = '0x884B77770b64af1e9b3D0D637cFea1C60f6fB645';
  const contractName = 'Perrotin';

  before(async () => {
    accounts = await ethers.getSigners();
    let factory = await ethers.deployContract("PNFTLibrary");
    const PNFTLibrary = await factory.waitForDeployment();
    factory = await ethers.getContractFactory("PersonalNFT",
      { libraries: {
        PNFTLibrary: await PNFTLibrary.getAddress(),
      }
    });
    pnft = await (await upgrades.deployProxy(
      factory,
      [ contractName, 'PRT', 'perrotin.com', payee ],
      { unsafeAllow: ["external-library-linking"] },
    )).waitForDeployment();
  });

  it('should mint one item', async () => {
    const tokenId = await mintOneItem(pnft, accounts);
    const tokenURI = await pnft.tokenURI(tokenId);
    const hexToken = ethers.zeroPadValue(ethers.toBeHex(tokenId), 16);
    assert.strictEqual(
      tokenURI,
      `https://perrotin.com/meta/${contractName}/${hexToken}`
    );
  });

  it('a normal purchase should work', async () => {
    await normalPurchase(pnft, accounts, contractName);
  });

  it('cuts on sales', async () => {
    await cutOnSales(pnft, accounts, contractName);
  });

  it('seller can put on sale buyer can buy', async () => {
    await onSaleToBuy(pnft, accounts, contractName);
  });

  it('cannot transfer what you do not own', async () => {
    await notOwnedNoTransfer(pnft, accounts);
  });

  it('a sale token from previous owner is not valid', async () => {
    await oldOwnerToken(pnft, accounts, contractName);
  });

  it('a sale token from a user cannot be used by someone else', async () => {
    await badBuyerToken(pnft, accounts, contractName);
  });

  it('a sale token from operator becomes invalid on transfer', async () => {
    await operatorTokenKOAfterTransfer(pnft, accounts, contractName);
  });

  it('can buy for free (only pay gas)', async () => {
    await buyForFree(pnft, accounts, contractName);
  });

  it('can buy a non-minted item', async () => {
    await buyNonMinted(pnft, accounts, contractName, payee);
  });

  it('cannot buy under price', async () => {
    await doNotBuyUnderprice(pnft, accounts, contractName);
  });

  it('60% cut is not valid', async () => {
    await invalidCut(pnft, accounts, contractName);
  });

  it('Paused contract should not allow anything', async () => {
    await pausedContract(pnft, accounts, contractName);
  });

  it('Contract meta information URI', async () => {
    const contractURI = await pnft.contractURI();
    assert.strictEqual(
      contractURI,
      `https://perrotin.com/metacontract/${contractName}`
    );
  });
});
