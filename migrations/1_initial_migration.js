const { deployProxy } = require('@openzeppelin/truffle-upgrades');
const Migrations = artifacts.require("Migrations");
const Wallburners = artifacts.require("Wallburners");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');

module.exports = async function (deployer, network) {
  await deployer.deploy(Migrations);
  const proxy = await deployProxy(Wallburners, [], { deployer, kind: "uups" });
  if (['develop', 'test'].includes(network)) {
    await deployer.deploy(ExtMarketplace, proxy.address);
    fs.writeFileSync('/var/share/wb.addr', proxy.address);
  }
};
