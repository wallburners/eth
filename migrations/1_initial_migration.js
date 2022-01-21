const { deployProxy } = require('@openzeppelin/truffle-upgrades');
const Migrations = artifacts.require("Migrations");
const Wallburners = artifacts.require("Wallburners");
const ExtMarketplace = artifacts.require("ExtMarketplace");
const fs = require('fs');

module.exports = async function (deployer, network, accounts) {
  await deployer.deploy(Migrations);
  //  1_1 (aka Wallburners) dit not make it beyond rinkeby
  //  We want to test the upgrade sequence in develop and test.
  if (['develop', 'test', 'rinkeby'].includes(network)) {
    const proxy = await deployProxy(Wallburners, [], {
      deployer,
      kind: "uups",
    });
  }
  if (['develop', 'test'].includes(network)) {
    // Fund burnOp account
    const tx = await web3.eth.sendTransaction({
      from: accounts[3],
      to: '0xC539A22A53743A2083cc8673730522cf765E7c66',
      value: '10000000000000000000',
      gas: 30000,
    });
  }
};
