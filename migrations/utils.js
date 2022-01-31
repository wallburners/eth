function skip(currentMigration) {
  const [arg] = process.argv.slice(-1);
  if (arg.slice(0, 7) === '--skip=') {
    return arg.slice(7).split(',').includes(currentMigration.toString());
  } else {
    return false;
  }
}
module.exports = { skip };
