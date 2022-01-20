const { deployProxy } = require('@openzeppelin/truffle-upgrades');
const Migrations = artifacts.require("Migrations");
const Wallburners = artifacts.require("Wallburners");
const URIBuilder = artifacts.require("URIBuilder");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');

module.exports = async function (deployer, network, accounts) {
  await deployer.deploy(Migrations);
  await deployer.deploy(URIBuilder);
  await deployer.link(URIBuilder, Wallburners);
  const proxy = await deployProxy(Wallburners, [], {
    deployer,
    kind: "uups",
    unsafeAllow: [ 'external-library-linking' ],
  });
  if (['develop', 'test'].includes(network)) {
    // Fund burnOp account
    const tx = await web3.eth.sendTransaction({
      from: accounts[3],
      to: '0xC539A22A53743A2083cc8673730522cf765E7c66',
      value: '10000000000000000000',
      gas: 30000,
    });
    await deployer.deploy(ExtMarketplace, proxy.address);
    fs.writeFileSync('/var/share/wb.addr', proxy.address);
  }
};
