const fs = require('fs');

async function pnftContract(address) {
  const { abi } = JSON.parse(fs.readFileSync('PersonalNFT.json'))
  const [signer] = await ethers.getSigners();
  const contract = new ethers.BaseContract(address, abi, signer);
  return contract;
}

task("grantburnop", "Grants BurnOp role to an account")
  .addPositionalParam(
        'contract',
        'The address of the contract for which the role is being granted.',
      )
  .addPositionalParam('account', 'The account being granted burnOp role.')
  .setAction(async (taskArgs, hre) => {
    const { account, contract: address } = taskArgs;
    const signers = await ethers.getSigners();
    const contract = await pnftContract(address);
    const role = await contract.BURN_OPERATOR_ROLE();
    console.log('Checking role');
    const hasRole = await contract.hasRole(role, account);
    if (!hasRole) {
      console.log('Granting account', account, 'burn op role');
      // Get owner of contract
      const from = signers[1] ?? signers[0];
      await contract.connect(signers[0]).grantRole(role, account);
      console.log('Granted !!!');
    } else {
      console.log(account, 'already has role burn op');
    }
  });
