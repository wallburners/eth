async function hasLiveCode(contract) {
  const liveCode = await contract.interfaceAdapter.getCode(contract.address);
  if (liveCode === '0x') {
    return false;
  }
}
module.exports = { hasLiveCode };
