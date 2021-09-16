const Migrations = artifacts.require("Migrations");
const Wallburners = artifacts.require("Wallburners");

module.exports = function (deployer) {
  deployer.deploy(Migrations);
  deployer.deploy(Wallburners);
};
