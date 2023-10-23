const fs = require('fs');
const { deployPNFT } = require('./utils.js');

task("deploy", "Deploys a PNFT contract")
  .addPositionalParam(
    'name',
    'The name of the contract to deploy.',
  )
  .addPositionalParam('symbol', 'The symbol of the contract to deploy.')
  .addPositionalParam(
    'dns',
    'The full DNS of the contract (e.g. pp.wallburners.art for wallburners preprod).',
  )
  .addPositionalParam(
    'secondarysales',
    'The address to receive the cut from secondary sales.',
  )
  .setAction(async (taskArgs, hre) => {
    const [owner] = await hre.ethers.getSigners();
    console.log(`Deploying with ${owner.address}`);
    const { name, symbol, dns, secondarysales, library } = taskArgs;
    const pnft = await deployPNFT(
      name,
      symbol,
      dns,
      secondarysales,
      owner,
      library,
    );
    const addr = await pnft.getAddress();
    console.log(`Contract ${name} deployed at address ${addr}`);
  });
