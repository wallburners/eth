async function isTrulyDeployed(contract) {
  const liveCode = await contract.interfaceAdapter.getCode(contract.address);
  return liveCode === contract.bytecode;
}
module.exports = { isTrulyDeployed };
