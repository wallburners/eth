const { deployProxy, upgradeProxy } = require('@openzeppelin/truffle-upgrades');
const Migrations = artifacts.require("Migrations");
const Wallburners1_2 = artifacts.require("Wallburners1_2");
const Wallburners = artifacts.require("Wallburners");
const WBLibrary = artifacts.require("WBLibrary");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');
const { hasLiveCode } = require('./utils.js');

module.exports = async function (deployer, network, accounts) {
  // Previous version not deployed and not target version
  const wbIsLive = await hasLiveCode(Wallburners);
  if (!wbIsLive) return;
  await deployer.deploy(WBLibrary);
  await deployer.link(WBLibrary, Wallburners1_2);
  const existing = await Wallburners.deployed();
  const proxy = await upgradeProxy(existing.address,
    Wallburners1_2,
    { deployer, kind: "uups", unsafeAllow: [ 'external-library-linking' ] },
  );
};
