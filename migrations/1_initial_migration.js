const Migrations = artifacts.require("Migrations");
const Wallburners = artifacts.require("Wallburners");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');

module.exports = async function (deployer) {
  await deployer.deploy(Migrations);
  await deployer.deploy(Wallburners);
  await deployer.deploy(ExtMarketplace, Wallburners.address);
  // Mint first NFT for tests.
  const wb = await Wallburners.deployed();
  wb.mint(1, 1);
  fs.writeFileSync('/var/share/wb.addr', Wallburners.address);
};
