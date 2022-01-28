const { deployProxy, upgradeProxy } = require('@openzeppelin/truffle-upgrades');
const Migrations = artifacts.require("Migrations");
const Wallburners1_2 = artifacts.require("Wallburners1_2");
const Wallburners = artifacts.require("Wallburners");
const WBLibrary = artifacts.require("WBLibrary");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');
const { isTrulyDeployed } = require('./utils.js');

module.exports = async function (deployer, network, accounts) {
  await deployer.deploy(WBLibrary);
  if (network === 'test') {
    await deployer.link(WBLibrary, Wallburners1_2);
  }
  let proxy;
  if (await isTrulyDeployed(Wallburners)) {
    const existing = await Wallburners.deployed();
    proxy = await upgradeProxy(existing.address,
      Wallburners1_2,
      { deployer, kind: "uups", unsafeAllow: [ 'external-library-linking' ] },
    );
  } else if (network === 'test') {
    proxy = await deployProxy(Wallburners1_2, [], {
      deployer,
      kind: "uups",
      unsafeAllow: [ 'external-library-linking' ],
    });
  }
};
