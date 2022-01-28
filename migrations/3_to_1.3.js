const { deployProxy, upgradeProxy } = require('@openzeppelin/truffle-upgrades');
const Wallburners1_3 = artifacts.require("Wallburners1_3");
const Wallburners1_2 = artifacts.require("Wallburners1_2");
const Wallburners = artifacts.require("Wallburners");
const WBLibrary = artifacts.require("WBLibrary");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');
const { isTrulyDeployed } = require('./utils.js');

module.exports = async function (deployer, network, accounts) {
  const libraryDeployed = await isTrulyDeployed(WBLibrary);
  if (!libraryDeployed) {
    await deployer.deploy(WBLibrary);
  }
  await deployer.link(WBLibrary, Wallburners1_3);
  let proxy;
  let existing;
  if (await isTrulyDeployed(Wallburners)) {
    existing = await Wallburners.deployed();
  } else if (await isTrulyDeployed(Wallburners1_2)) {
    existing = await Wallburners1_2.deployed();
  }
  if (existing === undefined) {
    proxy = await deployProxy(Wallburners1_3, [], {
      deployer,
      kind: "uups",
      unsafeAllow: [ 'external-library-linking' ],
    });
  } else {
    proxy = await upgradeProxy(existing.address,
      Wallburners1_3,
      { deployer, kind: "uups", unsafeAllow: [ 'external-library-linking' ] },
    );
  }
  if (network === 'test') {
    await deployer.deploy(ExtMarketplace, proxy.address);
  } else if (network === 'develop') {
    await deployer.deploy(ExtMarketplace, proxy.address);
    fs.writeFileSync('/var/share/wb.addr', proxy.address);
  }
  const abiJSON = {
    contractName: 'Wallburners',
    abi: Wallburners1_3.abi,
  };
  fs.writeFileSync('Wallburners.json', JSON.stringify(abiJSON));
};
