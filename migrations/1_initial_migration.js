const Migrations = artifacts.require("Migrations");
const Wallburners = artifacts.require("Wallburners");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');

module.exports = async function (deployer, network) {
  await deployer.deploy(Migrations);
  await deployer.deploy(Wallburners);
  if (network === 'develop') {
    await deployer.deploy(ExtMarketplace, Wallburners.address);
    fs.writeFileSync('/var/share/wb.addr', Wallburners.address);
  }
};
