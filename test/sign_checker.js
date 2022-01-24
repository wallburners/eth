const WBSignChecker = artifacts.require('WBSignChecker');
const Wallburners = artifacts.require('Wallburners1_2');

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

async function signPriceWithAccount(account, tokenId, price, owner, deadline) {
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
    {t: 'bytes32', v: web3.utils.padLeft(WBSignChecker.address, 64)},
  );
  typeHash = web3.utils.soliditySha3("SP(uint256 tokenId,uint256 price,address owner,uint256 deadline)");
  const structHash = web3.utils.soliditySha3(
    {t: 'bytes32', v: typeHash},
    {t: 'uint256', v: tokenId},
    {t: 'uint256', v: price},
    {t: 'bytes32', v: web3.utils.padLeft(owner, 64)},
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
  return {hash: hashTypedDataV4, web3Sig: signature, openZig: openZeppelinSig};
}

contract('WBSignerChecker', async accounts => {
  it('Should retrieve signer', async () => {
    const wbSign = await WBSignChecker.deployed();
    const a = await accountByRole(accounts);
    const tokenId = 12884901890;
    const price = '2000000000000';
    const owner = a.seller;
    const deadline = (new Date()).getTime() + 120000;
    const {hash, web3Sig, openZig} = await signPriceWithAccount(
      a.burnOperator,
      tokenId,
      price,
      owner,
      deadline
    );
    const signer = await wbSign.getSigner(
      tokenId,
      price,
      owner,
      deadline,
      openZig,
    );
    assert.strictEqual(signer, a.burnOperator);
  });
});
