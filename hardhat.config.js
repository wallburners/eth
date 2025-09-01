require("@nomicfoundation/hardhat-toolbox");
require('@openzeppelin/hardhat-upgrades');

require('./scripts/grantBurnOpTask.js');
require('./scripts/deployPNFTTask.js');

const DEF = '7c56f45a6877ec96ec1b056ba4d1b0fddb50aa9baf4acbd6df3cd30bcc6b4ce5';
module.exports = {
  defaultNetwork: "hardhat",
  networks: {
    hardhat: {
      //  If not, tests get stuck waiting for "confirmation" (block after tx)
      mining: {
        auto: true,
        interval: 500,
      },
      throwOnTransactionFailures: true,
      //  Run npx hardhat node with a different chainId
      chainId: Number(process.env.CHAIN_ID ?? 31337)
    },
    dev: {
      accounts: [
        process.env.PRIVATE_KEY_HEX ?? DEF,
      ],
      url: 'http://localhost:8545',
      chainId: 31337,
    },
    "dev-polygon": {
      accounts: {
        mnemonic: 'test test test test test test test test test test test junk',
      },
      url: 'http://localhost:8546',
      chainId: 31338,
    },
    "integration-polygon": {
      accounts: {
        mnemonic: 'tip carry zebra fury fitness reason hamster squeeze clerk comic idea change',
      },
      url: `https://polygon-amoy.infura.io/v3/ef3b43fd25fd49b2af6eac021cf5f265`,
      chainId: 80002,
    },
    integration: {
      accounts: {
        mnemonic: 'tip carry zebra fury fitness reason hamster squeeze clerk comic idea change',
      },
      url: `https://sepolia.infura.io/v3/ef3b43fd25fd49b2af6eac021cf5f265`,
      chainId: 11155111,
    },
    preprod: {
      accounts: [
        process.env.PRIVATE_KEY_HEX ?? DEF,
      ],
      url: 'https://sepolia.infura.io/v3/ef3b43fd25fd49b2af6eac021cf5f265',
      chainId: 11155111,
    },
    "preprod-base": {
      accounts: [
        process.env.PRIVATE_KEY_HEX ?? DEF,
      ],
      url: 'https://base-sepolia.infura.io/v3/ef3b43fd25fd49b2af6eac021cf5f265',
      chainId: 84532,
    },
    "base": {
      accounts: [
        process.env.PRIVATE_KEY_HEX ?? DEF,
      ],
      url: 'https://base-mainnet.infura.io/v3/f5987a8cc31f4cbf85109774f163904d',
      chainId: 8453,
    },
     live: {
      accounts: [
        process.env.PRIVATE_KEY_HEX ?? DEF,
      ],
      url: 'https://mainnet.infura.io/v3/f5987a8cc31f4cbf85109774f163904d',
      chainId: 1,
    },
  },
  solidity: {
    version: "0.8.17",
  },
};
