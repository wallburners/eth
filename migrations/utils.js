async function hasLiveCode(contract) {
  if (contract.networks[contract.network_id] === undefined) {
    // Network unheard of => it's not deployed
    return false;
  }
  const liveCode = await contract.interfaceAdapter.getCode(contract.address);
  if (liveCode === '0x') {
    return false;
  }
}
module.exports = { hasLiveCode };
