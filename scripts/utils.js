async function deployPNFT(
  name,
  symbol,
  dns,
  secondarySalesAddress,
  signer,
) {
  let factory;
  factory = await ethers.deployContract("PNFTLibrary", signer);
  const PNFTLibrary = await factory.waitForDeployment();
  const addr = await PNFTLibrary.getAddress();
  console.log(`PNFTLibrary deployed at address ${addr}`);
  factory = await ethers.getContractFactory("PersonalNFT", {
    libraries: { PNFTLibrary: addr },
    signer,
  });
  const pnft = await (await upgrades.deployProxy(
    factory,
    [name, symbol, dns, secondarySalesAddress],
    { kind: 'uups', unsafeAllow: ["external-library-linking"] },
  )).waitForDeployment();
  return pnft;
}

module.exports = { deployPNFT };
