const { upgradeProxy } = require('@openzeppelin/truffle-upgrades');
const Migrations = artifacts.require("Migrations");
const Wallburners1_2 = artifacts.require("Wallburners1_2");
const Wallburners = artifacts.require("Wallburners");
const URIBuilder = artifacts.require("URIBuilder");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');

module.exports = async function (deployer, network, accounts) {
  await deployer.deploy(URIBuilder);
  await deployer.link(URIBuilder, Wallburners1_2);
  let proxy;
  if (Wallburners.isDeployed()) {
    const existing = await Wallburners.deployed();
    proxy = await upgradeProxy(existing.address,
      Wallburners1_2,
      { deployer, kind: "uups", unsafeAllow: [ 'external-library-linking' ] },
    );
  } else {
    proxy = await deployProxy(Wallburners1_2, [], {
      deployer,
      kind: "uups",
      unsafeAllow: [ 'external-library-linking' ],
    });
  }
  if (network === 'test') {
    await deployer.deploy(ExtMarketplace, proxy.address);
  } else if (network === 'develop') {
    fs.writeFileSync('/var/share/wb.addr', proxy.address);
  }
};
