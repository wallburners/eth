const { deployProxy, upgradeProxy } = require('@openzeppelin/truffle-upgrades');
const PersonalNFT = artifacts.require("PersonalNFT");
const PNFTLibrary = artifacts.require("PNFTLibrary");
const fs = require('fs');
const { netLookup } = require('./utils.js');

module.exports = async function (deployer, network, accounts) {
  try {
    await PNFTLibrary.deployed();
  } catch (err) {
    if (err.message.includes('has not been deployed')) {
      await deployer.deploy(PNFTLibrary);
    }
  }
  await deployer.link(PNFTLibrary, PersonalNFT);
  const prefix = netLookup({
    develop: 'dev.',
    goerli: 'int.',
    sepolia: 'pp.',
    live: 'mp.',
  }, network) ?? '';
  const secondary = netLookup({
    develop: '0x1919F385e763e1dcc7cA0DFE3912799F5AC9CE38',
    goerli: '0x1919F385e763e1dcc7cA0DFE3912799F5AC9CE38',
    sepolia: '0x1919F385e763e1dcc7cA0DFE3912799F5AC9CE38',
    live: '0x1919F385e763e1dcc7cA0DFE3912799F5AC9CE38',
  }, network);
  const unboundedDeploy = deployer.deploy;
  const boundedDeploy = unboundedDeploy.bind(deployer);
  deployer.deploy = (contract, ...args) => {
    return boundedDeploy(contract, ...args, { from: accounts[1] });
  };
  proxy = await deployProxy(
    PersonalNFT,
    ["Moonspace", "MNSPC", `${prefix}moonspace.io`, secondary],
    { deployer, kind: "uups", unsafeAllow: [ 'external-library-linking' ]},
  );
  deployer.deploy = boundedDeploy;
  if (network === 'develop') {
    fs.writeFileSync('/var/share/moonspace.addr', proxy.address);
  }
};
