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
    develop: '0xfe3424C7150CED6800735641eaAd2C36DdcF148D',
    goerli: '0xfe3424C7150CED6800735641eaAd2C36DdcF148D',
    sepolia: '0x5e60a9fB24Ca02F6A1AE5A5D01b314fEA7946311',
    live: '0x650e4b1719Cfa7665f7dC7fB59b19e244A6FB3e2',
  }, network);
  proxy = await deployProxy(
    PersonalNFT,
    ["99CamerasClub", "99CC", `${prefix}99cameras.club`, secondary],
    { deployer, kind: "uups", unsafeAllow: [ 'external-library-linking' ]},
  );
  if (network === 'develop') {
    fs.writeFileSync('/var/share/99cams.addr', proxy.address);
  }
};
