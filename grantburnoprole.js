
module.exports = async function(callback) {
  let account;
  let next = false;
  process.argv.forEach((a) => {
    if (a === 'grantburnoprole.js') {
      next = true;
    } else if (next) {
      account = a;
      next = false;
    }
  });
  try {
    const Wallburners = artifacts.require('Wallburners1_3');
    const wb = await Wallburners.deployed();
    const role = await wb.BURN_OPERATOR_ROLE.call();
    console.log('Checking role');
    const hasRole = await wb.hasRole(role, account);
    if (!hasRole) {
      console.log('Granting account', account, 'burn op role');
      await wb.grantRole(role, account);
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
