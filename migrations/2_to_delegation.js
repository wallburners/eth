const { deployProxy } = require('@openzeppelin/truffle-upgrades');
const Migrations = artifacts.require("Migrations");
const Wallburners1_2 = artifacts.require("Wallburners1_2");
const WBERC721 = artifacts.require("WBERC721");
const WBSignChecker = artifacts.require("WBSignChecker");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');

module.exports = async function (deployer, network, accounts) {
  await deployer.deploy(WBERC721);
  const wbERC721 = await WBERC721.deployed();
  await deployer.deploy(WBSignChecker);
  await deployer.deploy(Wallburners1_2);
  const proxy = await deployProxy(Wallburners1_2, [
    WBERC721.address,
    WBSignChecker.address
  ], {
    deployer,
    kind: "uups",
  });
  await wbERC721.transferOwnership(Wallburners1_2.address);
  const wb = await Wallburners1_2.deployed();
  const BURN_OPERATOR_ROLE = await wb.BURN_OPERATOR_ROLE.call()
  proxy.grantRole(BURN_OPERATOR_ROLE, accounts[1]);
  if (network === 'test') {
    await deployer.deploy(ExtMarketplace, proxy.address);
  } else if (network === 'develop') {
    fs.writeFileSync('/var/share/wb.addr', proxy.address);
  }
};
