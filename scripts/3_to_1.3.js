const { deployProxy, upgradeProxy } = require('@openzeppelin/truffle-upgrades');
const Wallburners1_3 = artifacts.require("Wallburners1_3");
const Wallburners1_2 = artifacts.require("Wallburners1_2");
const Wallburners = artifacts.require("Wallburners");
const WBLibrary = artifacts.require("WBLibrary");
const WBLibrary2 = artifacts.require("WBLibrary2");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');
const { hasLiveCode } = require('./utils.js');

module.exports = async function (deployer, network, accounts) {
  let proxy;
  const wbIsLive = await hasLiveCode(Wallburners);
  if (!wbIsLive) {
    // Directly deploy current version.
    await deployer.deploy(WBLibrary2);
    await deployer.link(WBLibrary2, Wallburners1_3);
    proxy = await deployProxy(Wallburners1_3, [], {
      deployer,
      kind: "uups",
      unsafeAllow: [ 'external-library-linking' ],
    });
  } else {
    // Upgrade it.
    await deployer.deploy(WBLibrary2);
    proxy = await upgradeProxy(Wallburners.address,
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
