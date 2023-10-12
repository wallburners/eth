const ExtERC721 = artifacts.require("ExtERC721");
const fs = require('fs');

module.exports = async function (deployer, network, accounts) {
  if (network === 'develop') {
    await deployer.deploy(ExtERC721);
    const erc721 = await ExtERC721.deployed();
    fs.writeFileSync('/var/share/exterc721.addr', erc721.address);
  }
};
