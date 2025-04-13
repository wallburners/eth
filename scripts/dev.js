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
  let factory = await ethers.deployContract("WBLibrary2");
  const WBLibrary2 = await factory.waitForDeployment();
  factory = await ethers.getContractFactory("Wallburners1_3", {
    libraries: {
      WBLibrary2: await WBLibrary2.getAddress(),
    }
  });
  const wb = await (await upgrades.deployProxy(
    factory,
    [],
    { kind: 'uups', unsafeAllow: ["external-library-linking"] },
  )).waitForDeployment();
  await grantBurnOp(wb);
  fs.writeFileSync('/var/share/wb.addr', await wb.getAddress());
  fs.copyFileSync(
    'artifacts/contracts/Wallburners1_3.sol/Wallburners1_3.json',
    'Wallburners.json',
  );
  factory = await ethers.deployContract("PNFTLibrary");
  const pnft = await deployPNFT(
    "Perrotin",
    "PRT",
    "perrotin.com",
    "0x884B77770b64af1e9b3D0D637cFea1C60f6fB645",
  );
  await grantBurnOp(pnft);
  fs.writeFileSync('/var/share/pnft.addr', await pnft.getAddress());
  fs.copyFileSync(
    'artifacts/contracts/PersonalNFT.sol/PersonalNFT.json',
    'PersonalNFT.json',
  );
  factory = await ethers.deployContract("ExtERC721");
  const erc721 = await factory.waitForDeployment();
  fs.writeFileSync('/var/share/exterc721.addr', await erc721.getAddress());
  const cams = await deployPNFT(
    "99CamerasClub",
    "99CC",
    `dev.99cameras.club`,
    '0xfe3424C7150CED6800735641eaAd2C36DdcF148D',
  );
  await grantBurnOp(cams);
  fs.writeFileSync('/var/share/99cams.addr', await cams.getAddress());
  const moonspace = await deployPNFT(
    "Moonspace",
    "MNSPC",
    `dev.moonspace.io`,
    '0x1919F385e763e1dcc7cA0DFE3912799F5AC9CE38',
    signers[1],
  );
  await grantBurnOp(moonspace);
  fs.writeFileSync('/var/share/moonspace.addr', await moonspace.getAddress());
  await fundBurnOp();
  factory = await ethers.deployContract("CheckTokenTest", signers[1]);
  const checkTokenTest = await factory.waitForDeployment();
  fs.writeFileSync(
    '/var/share/checkTokenTest.addr',
    await checkTokenTest.getAddress(),
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
