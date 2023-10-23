async function deployPNFT(name, symbol, dns, secondarySalesAddress, signer) {
  let factory = await ethers.deployContract("PNFTLibrary", signer);
  const PNFTLibrary = await factory.waitForDeployment();
  factory = await ethers.getContractFactory("PersonalNFT", {
    libraries: {
      PNFTLibrary: await PNFTLibrary.getAddress(),
    },
    signer,
  });
  const pnft = await (await upgrades.deployProxy(
    factory,
    [name, symbol, dns, secondarySalesAddress],
    { kind: 'uups', unsafeAllow: ["external-library-linking"] },
  )).waitForDeployment();
  return pnft;
}

function netLookup(config, key) {
  return config[key];
}

module.exports = { deployPNFT, netLookup };
