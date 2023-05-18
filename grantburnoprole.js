
async function pnftContract(address) {
  const pnft = artifacts.require('PersonalNFT');
  console.log('getting contract');
  const contract = await new Promise((res) => {
    pnft.at(address).then((v) => res(v));
  });
  console.log('GOT contract');
  return contract;
}

module.exports = async function(callback) {
  let i;
  for (i = 0; i < process.argv.length; i++) {
    if (process.argv[i] === 'grantburnoprole.js') {
      i++;
      break;
    }
  }
  if (process.argv.length !== i + 2) {
    callback('Usage: grantburnoprole.js 0xACCOUNT 0xCONTRACT_ADDR');
    return;
  }
  const account = process.argv[i];
  const address = process.argv[i + 1];
  try {
    let contract;
    if (address) {
      contract = await pnftContract(address);
    } else {
      const wb = await artifacts.require('Wallburners1_3');
      contract = await wb.deployed();
    }
    const role = await contract.BURN_OPERATOR_ROLE.call();
    console.log('Checking role');
    const hasRole = await contract.hasRole(role, account);
    if (!hasRole) {
      console.log('Granting account', account, 'burn op role');
      // Get owner of contract
      const from = contract.constructor.currentProvider.addresses[1] ??
        contract.constructor.currentProvider.addresses[0];
      await contract.grantRole(role, account, {from});
      console.log('Granted !!!');
    } else {
      console.log(account, 'already has role burn op');
    }
    callback();
  } catch (err) {
    console.log(err);
    callback(err);
  }
}
