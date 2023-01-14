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

function netLookup(config, key) {
  return config[key] ?? config[`${key.replace('-fork','')}`];
}

module.exports = { hasLiveCode, netLookup };
