const fs = require('fs');
const { deployPNFT } = require('./utils.js');

const burnOpAddr = '0xC539A22A53743A2083cc8673730522cf765E7c66';
async function grantBurnOp(contract) {
  const BURNOP_ROLE = await contract.BURN_OPERATOR_ROLE();
  if (!(await contract.hasRole(BURNOP_ROLE, burnOpAddr))) {
    await contract.grantRole(BURNOP_ROLE, burnOpAddr);
  }
}

async function fundBurnOp() {
  const [owner] = (await ethers.getSigners()).slice(-1)
  await owner.sendTransaction({
    to: burnOpAddr,
    value: ethers.parseEther('100'),
  });
}

( async () => {
  const signers = await ethers.getSigners();
  const nftbook = await deployPNFT(
    "NFTBook",
    "NFTBOOK",
    `dev.nftbook.be`,
    '0xBcd4042DE499D14e55001CcbB24a551F3b954096',
    signers[1],
  );
  await grantBurnOp(nftbook);
  fs.writeFileSync('/var/share/nftbook.addr', await nftbook.getAddress());
  await fundBurnOp();
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
