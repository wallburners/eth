const { deployProxy, upgradeProxy } = require('@openzeppelin/truffle-upgrades');
const PersonalNFT = artifacts.require("PersonalNFT");
const WBLibrary2 = artifacts.require("WBLibrary2");
const fs = require('fs');

module.exports = async function (deployer, network, accounts) {
  let proxy;
  await deployer.deploy(WBLibrary2);
  await deployer.link(WBLibrary2, PersonalNFT);
  proxy = await deployProxy(
    PersonalNFT,
    ["Damove", "DMV", "0x884B77770b64af1e9b3D0D637cFea1C60f6fB645"],
    { deployer, kind: "uups", unsafeAllow: [ 'external-library-linking' ]},
  );
  if (network === 'develop') {
    fs.writeFileSync('/var/share/pnft.addr', proxy.address);
  }
  const abiJSON = {
    contractName: 'Wallburners',
    abi: PersonalNFT.abi,
  };
  fs.writeFileSync('PersonalNFT.json', JSON.stringify(abiJSON));
};
